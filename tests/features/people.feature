Feature: The people of the workspace
  As the owner of the workspace
  I want to see its members, invite people and group them
  So that the right people read and write

  Scenario: The members of the workspace and their roles
    Given I am logged in as "administrator"
    Then the members of the workspace should list "administrator@example.com" as "Owner"
    And the members of the workspace should list "member@example.com" as "Member"
    And the members of the workspace should not list "webship-test@example.com"

  Scenario: An invitation is sent and revoked
    Given I am logged in as "administrator"
    When I invite "webship-test@example.com" to the workspace as "Member"
    Then I should see the notice "Invitation sent"
    And the pending invitations should list "webship-test@example.com" as "Member"
    When I revoke the invitation of "webship-test@example.com"
    Then the pending invitations should not list "webship-test@example.com"

  Scenario: A group is made, given a member, and deleted
    Given I am logged in as "administrator"
    When I create the group "webship-test group" with the description "Made by a test"
    And I add "member" to the group "webship-test group"
    Then the group "webship-test group" should list "member@example.com"
    And the group "Everyone" should list "administrator@example.com"
    When I delete the group "webship-test group"
    Then the groups should not list "webship-test group"
    And the groups should list "Everyone"

  Scenario: A member sees the members but may not invite
    Given I am logged in as "member"
    Then the members of the workspace should list "administrator@example.com" as "Owner"
    And I should not see "Invite members"
