#!/usr/bin/env bash
# Builds the site the suite runs against, in a DDEV project of type php (nginx-fpm, no database container of DDEV's):
#
#   https://<project>.ddev.site   the wiki (its official image at a pinned release, the community edition: no licence
#                                 key, telemetry off), through the web container's nginx (site/ddev/nginx-site.conf)
#
# The app's database (PostgreSQL) and queue (Redis) are services of the project too (site/ddev/docker-compose.wiki.yaml).
# Each container is capped at MEMORY_LIMIT.
#
# What the build puts in the app (the suite reads these and leaves them as they are):
#   the workspace "Webship Wiki"; its first space "General" (the app makes it); the space "Handbook" (slug HB) with
#   the pages "Getting started" (with the child page "Install") and "Release notes", and the members of the workspace
#   as its writers.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                          (default docmoststeps)
#   SITE_DIR          the project folder                             (default a new temporary folder)
#   APP_VERSION       the release of the app's image                 (default 0.98.2)
#   DB_IMAGE          the database image                             (default postgres:18-alpine)
#   REDIS_IMAGE       the queue image                                (default redis:8-alpine)
#   ACCOUNT_PASSWORD  the password of the accounts below             (default the workspace's shared test password)
#   MEMORY_LIMIT      the memory cap of each container               (default 1g)
#   START_LOCK        a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#   FIRST_RUN         1: make no workspace and no account: the app shows its first-run setup form (the @first-run
#                     feature fills it); then ACCOUNTS_ONLY=1 adds the rest
#   ACCOUNTS_ONLY     1: build nothing; write the accounts below again, and the content above when it is missing
#   CLEAN_ONLY        1: build nothing; delete what a run that stopped half-way left behind: the pages, spaces,
#                     groups, comments and invitations whose name starts with "webship-test"
#   COUNTS_ONLY       1: build nothing; print what the site holds (accounts, groups, spaces, pages, comments, shares,
#                     favourites, labels, invitations, attachments)
#
# The accounts are configuration: this script makes them and cucumber.js names them; the features never create or
# delete one. Each signs in with its email address.
#   administrator  administrator@example.com  the owner of the workspace (the setup form makes it)
#   member         member@example.com         a member of the workspace (no workspace settings)
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-docmoststeps}"
APP_VERSION="${APP_VERSION:-0.98.2}"
DB_IMAGE="${DB_IMAGE:-postgres:18-alpine}"
REDIS_IMAGE="${REDIS_IMAGE:-redis:8-alpine}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
DEFAULT_PASSWORD='dD.123123ddd'
SITE_URL="https://${PROJECT_NAME}.ddev.site"
APP_CONTAINER="ddev-${PROJECT_NAME}-wiki"
DB_CONTAINER="ddev-${PROJECT_NAME}-postgres"

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A SQL query on the app's database; the result unaligned, one row a line.
sql() { docker exec -i "$DB_CONTAINER" psql -U docmost -d docmost -qAt -v ON_ERROR_STOP=1 < <(printf '%s\n' "$1"); }

# A Node.js script run in the app's container, read from stdin (a password in it never goes on a command line). It
# talks to the app at http://localhost:3000 with fetch; `password` is the accounts' password.
app_node() {
  local body="$1"
  {
    printf 'const password = %s;\n' "$(P="${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}" python3 -c 'import json,os; print(json.dumps(os.environ["P"]))')"
    printf '%s\n' "$body"
  } | docker exec -i -w /app "$APP_CONTAINER" node -
}

wait_for_app() {
  local i
  for i in $(seq 1 150); do
    if docker exec "$APP_CONTAINER" node -e 'fetch("http://localhost:3000/api/health").then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' > /dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "The app did not answer at http://localhost:3000 in its container; the last lines of its log:" >&2
  docker logs --tail 60 "$APP_CONTAINER" >&2 || true
  return 1
}

# The accounts (see the header) and the content, in two passes.
#
# First, an account that is there already gets its name, its role and its password back: a bcrypt hash made in the
# app's container (with the app's own bcrypt) is written to its row in the database (the hash goes through a pipe,
# never a command line).
#
# Then, through the app's own API: the setup makes the workspace and its owner when there is none; a missing member
# is invited and accepts the invitation (no mail leaves the project: the link comes from the API); the content is made
# when it is missing.
reset_accounts() {
  app_node '
const { createRequire } = require("module");
const bcrypt = createRequire("/app/apps/server/package.json")("bcrypt");
(async () => {
  const hash = await bcrypt.hash(password, 12);
  for (const [name, role] of [["administrator", "owner"], ["member", "member"]]) {
    process.stdout.write(`update users set name = $q$${name}$q$, role = $q$${role}$q$, password = $q$${hash}$q$, deactivated_at = null, deleted_at = null where email = $q$${name}@example.com$q$;\n`);
  }
})();
' | sql "$(cat)" > /dev/null
}

write_content() {
  app_node '
const base = "http://localhost:3000/api";
let cookie = "";
async function call(path, body, allow = []) {
  const res = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body || {}) });
  const token = (res.headers.getSetCookie ? res.headers.getSetCookie() : []).map((c) => c.split(";")[0]).find((c) => c.startsWith("authToken="));
  if (token && !cookie) cookie = token;
  const text = await res.text();
  if (!res.ok && !allow.includes(res.status)) throw new Error(`${path}: ${res.status} ${text.slice(0, 200)}`);
  let parsed = text; try { parsed = JSON.parse(text); parsed = parsed && parsed.data !== undefined ? parsed.data : parsed; } catch {}
  return { status: res.status, data: parsed };
}
const items = (r) => (r.data && r.data.items) || [];
(async () => {
  // The workspace and its owner (the setup form of a new instance, through its API), or a session of the owner.
  const setup = await call("/auth/setup", { workspaceName: "Webship Wiki", name: "administrator", email: "administrator@example.com", password }, [401, 403, 404]);
  if (setup.status === 200) console.log("  made the workspace Webship Wiki and its owner administrator@example.com");
  else await call("/auth/login", { email: "administrator@example.com", password });
  console.log("  administrator: administrator@example.com, owner of the workspace");

  // The member: invited, then the invitation accepted with the link the API gives (no mail is sent).
  const members = items(await call("/workspace/members", { limit: 100, query: "member@example.com" }));
  if (!members.some((m) => m.email === "member@example.com")) {
    await call("/workspace/invites/create", { emails: ["member@example.com"], role: "member", groupIds: [] });
    const invitation = items(await call("/workspace/invites", { limit: 100 })).find((i) => i.email === "member@example.com");
    const link = await call("/workspace/invites/link", { invitationId: invitation.id });
    const token = new URL(link.data.inviteLink).searchParams.get("token");
    const saved = cookie; cookie = "";
    await call("/workspace/invites/accept", { invitationId: invitation.id, name: "member", password, token });
    cookie = saved;
  }
  console.log("  member: member@example.com, member of the workspace");

  // The space "Handbook" with its pages, the group Everyone as its writers.
  let space = items(await call("/spaces", { limit: 100 })).find((s) => s.slug === "handbook");
  if (!space) {
    space = (await call("/spaces/create", { name: "Handbook", slug: "handbook", description: "How the team works" })).data;
    const everyone = items(await call("/groups", { limit: 100 })).find((g) => g.name === "Everyone");
    await call("/spaces/members/add", { spaceId: space.id, role: "writer", userIds: [], groupIds: [everyone.id] });
    const page = async (title, content, parentPageId) => (await call("/pages/create", { spaceId: space.id, title, content, format: "markdown", ...(parentPageId ? { parentPageId } : {}) })).data;
    const start = await page("Getting started", "Welcome to the handbook.\n\n## First steps\n\nRead the install guide, then the release notes.");
    await page("Install", "Install the tools the team uses.", start.id);
    await page("Release notes", "What changed in each release.");
  }
  console.log("  the space Handbook (handbook): Getting started (Install), Release notes; Everyone can edit");
})().catch((e) => { console.error(e.message); process.exit(1); });
'
}

write_accounts_and_content() {
  reset_accounts
  write_content
}

# What a run that stopped half-way left behind (see CLEAN_ONLY), deleted from the database; the app's own cascades
# take the history, shares, favourites and comments of a page with it.
clean_leftovers() {
  sql "
delete from comments where content::text like '%webship-test%';
delete from workspace_invitations where email like 'webship-test%';
delete from groups where name like 'webship-test%';
delete from pages where id in (select id from pages where title like 'webship-test%' or space_id in (select id from spaces where name like 'webship-test%'));
delete from spaces where name like 'webship-test%';
update users set settings = '{}'::jsonb where email in ('administrator@example.com', 'member@example.com') and settings is not null and settings::text <> '{}';
" > /dev/null
  echo "  deleted what a run left behind (webship-test pages, spaces, groups, comments, invitations)"
}

# What the site holds, one sorted line each, to compare runs (a run must leave it as it found it).
counts() {
  sql "
select 'accounts: ' || coalesce(string_agg(email || '(' || role || case when deactivated_at is null then '' else ',deactivated' end || ')', ' ' order by email), 'none') from users where deleted_at is null;
select 'groups: ' || coalesce(string_agg(g.name || '(' || (select count(*) from group_users gu where gu.group_id = g.id) || ')', ' ' order by g.name), 'none') from groups g;
select 'spaces: ' || coalesce(string_agg(s.name || '(' || s.slug || case when s.deleted_at is null then '' else ',trash' end || ')', ' ' order by s.slug), 'none') from spaces s;
select 'space members: ' || coalesce(string_agg(s.slug || ':' || coalesce(u.email, g.name) || '=' || sm.role, ' ' order by s.slug, coalesce(u.email, g.name)), 'none') from space_members sm join spaces s on s.id = sm.space_id left join users u on u.id = sm.user_id left join groups g on g.id = sm.group_id;
select 'pages: ' || coalesce(string_agg(s.slug || '/' || coalesce(pp.title, '') || '/' || p.title || case when p.deleted_at is null then '' else ',trash' end, ' ' order by s.slug, coalesce(pp.title, ''), p.title), 'none') from pages p join spaces s on s.id = p.space_id left join pages pp on pp.id = p.parent_page_id;
select 'page text: ' || md5(coalesce(string_agg(p.title || ':' || coalesce(p.text_content, ''), '|' order by p.title), '')) from pages p;
select 'comments: ' || count(*) from comments;
select 'shares: ' || count(*) from shares;
select 'favorites: ' || count(*) from favorites;
select 'labels: ' || count(*) || ' page labels: ' || (select count(*) from page_labels) from labels;
select 'invitations: ' || coalesce(string_agg(email || '(' || role || ')', ' ' order by email), 'none') from workspace_invitations;
select 'attachments: ' || count(*) from attachments;
select 'preferences turned on: ' || coalesce((select string_agg(u.email || ':' || p.key, ' ' order by u.email, p.key) from users u, jsonb_each(coalesce(u.settings->'preferences', '{}'::jsonb)) p where p.value = 'true'::jsonb), 'none');
"
}

if [ "${ACCOUNTS_ONLY:-}${COUNTS_ONLY:-}${CLEAN_ONLY:-}" != "" ] && [ ! -f .ddev/config.yaml ]; then
  echo "SITE_DIR=${SITE_DIR} holds no site: give SITE_DIR the folder of the built site." >&2
  exit 1
fi
if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then write_accounts_and_content; exit 0; fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then counts; exit 0; fi
if [ "${CLEAN_ONLY:-}" = "1" ]; then clean_leftovers; exit 0; fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j < /dev/null > /dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j < /dev/null 2> /dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

mkdir -p public
cat > public/index.html <<'HTML'
<!doctype html><title>Served by the wiki</title><p>Every request of this project goes to the wiki.</p>
HTML
ddev config --project-type=php --docroot=public --project-name="$PROJECT_NAME" --nodejs-version=24 \
  --webserver-type=nginx-fpm --omit-containers=db < /dev/null
mkdir -p .ddev/nginx_full
cp "$REPO_DIR/site/ddev/nginx-site.conf" .ddev/nginx_full/nginx-site.conf
sed -e "s#@APP_IMAGE@#docker.io/docmost/docmost:${APP_VERSION}#" -e "s#@DB_IMAGE@#${DB_IMAGE}#" -e "s#@REDIS_IMAGE@#${REDIS_IMAGE}#" \
  -e "s#@MEMORY_LIMIT@#${MEMORY_LIMIT}#g" "$REPO_DIR/site/ddev/docker-compose.wiki.yaml" > .ddev/docker-compose.wiki.yaml
cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the web container of this project (nginx in front of the app).
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
YAML

# The app's secret and the database password, made once, in a file only its owner reads (the services read it as an
# env_file).
if [ ! -s .ddev/.env.wiki ]; then
  (
    umask 077
    python3 - > .ddev/.env.wiki <<'PY'
import secrets
db = secrets.token_hex(16)
print("\n".join([
    "APP_SECRET=" + secrets.token_hex(32),
    "DATABASE_URL=postgresql://docmost:" + db + "@postgres:5432/docmost?schema=public",
    "POSTGRES_USER=docmost", "POSTGRES_DB=docmost", "POSTGRES_PASSWORD=" + db,
]))
PY
  )
fi

if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi
wait_for_app

if [ "${FIRST_RUN:-}" != "1" ]; then
  write_accounts_and_content
fi

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
  echo "SITE_DIR=$SITE_DIR" >> "$GITHUB_ENV"
fi
echo "Built the wiki ${APP_VERSION} at ${SITE_URL}${FIRST_RUN:+, at its first run (no workspace yet)}"
