@must-fail
Feature: Assertions that must fail
  Each scenario asserts something that is not true on the test site; its last step must fail with the message its
  description announces, a hint and the page (tests/check-must-fail.js checks it). They only read the site.

  Scenario: A login that goes through is not refused
    Fails with: the sign-in went through: the page left the sign-in form
    When I try to log in with the email "member@example.com" and the password "dD.123123ddd"
    Then the login should be refused with "Email or password does not match"

  Scenario: The member is not the owner
    Fails with: No session of "administrator@example.com" is open.
    Given I am logged in as "member"
    Then I should be logged in as "administrator"

  Scenario: A visitor has no session
    Fails with: No session is open.
    Given I go to "/login"
    Then I should be logged in

  Scenario: An open session is open
    Fails with: A session is open.
    Given I am logged in as "member"
    Then I should not be logged in

  Scenario: An account the registry does not know
    Fails with: nobody
    Given I am logged in as "nobody"

  Scenario: No notice is shown out of nothing
    Fails with: The page shows no notice "Page moved to trash".
    Given I am logged in as "member"
    Then I should see the notice "Page moved to trash"

  Scenario: An empty field of a form that was not sent shows no error
    Fails with: The field "Email" shows no error "Email is required".
    Given I go to "/login"
    Then the field "Email" should show the error "Email is required"

  Scenario: A field that is not on the page
    Fails with: The page has no field "Nickname".
    Given I go to "/login"
    Then the field "Nickname" should show the error "Required"

  Scenario: A space that does not exist is not in the list
    Fails with: The list of spaces has no space "Marketing".
    Given I am logged in as "member"
    Then the list of spaces should show "Marketing"

  Scenario: A space that exists is in the list
    Fails with: The list of spaces still shows "Handbook".
    Given I am logged in as "member"
    Then the list of spaces should not show "Handbook"

  Scenario: A space that does not exist cannot be opened
    Fails with: The list of spaces has no space "Marketing".
    Given I am logged in as "member"
    When I open the space "Marketing"

  Scenario: The group of everyone does not read only
    Fails with: The members of the space do not list "Everyone" as "Can view".
    Given I am logged in as "administrator"
    And I open the space "Handbook"
    Then the members of the space should list "Everyone" as "Can view"

  Scenario: The trash of spaces holds no handbook
    Fails with: The trash of spaces holds no space "Handbook".
    Given I am logged in as "administrator"
    Then the trash of spaces should hold "Handbook"

  Scenario: A page under a collapsed page is not in the tree
    Fails with: The page tree does not show "Install".
    Given I am logged in as "member"
    And I open the space "Handbook"
    Then the page tree should show "Install"

  Scenario: A page of the tree is in the tree
    Fails with: The page tree still shows "Release notes".
    Given I am logged in as "member"
    And I open the space "Handbook"
    Then the page tree should not show "Release notes"

  Scenario: A page that does not exist cannot be opened
    Fails with: The page tree has no page "Roadmap".
    Given I am logged in as "member"
    And I open the space "Handbook"
    When I open the page "Roadmap"

  Scenario: A page has its own title
    Fails with: The page title is not "Install".
    Given I am logged in as "member"
    And I open the space "Handbook"
    And I open the page "Getting started"
    Then the page title should be "Install"

  Scenario: A page does not hold words it does not hold
    Fails with: The page content does not show "Lorem ipsum".
    Given I am logged in as "member"
    And I open the space "Handbook"
    And I open the page "Getting started"
    Then the page content should show "Lorem ipsum"

  Scenario: A page holds its words
    Fails with: The page content still shows "Welcome to the handbook.".
    Given I am logged in as "member"
    And I open the space "Handbook"
    And I open the page "Getting started"
    Then the page content should not show "Welcome to the handbook."

  Scenario: A page has no heading it does not have
    Fails with: The page content shows no heading "Last steps".
    Given I am logged in as "member"
    And I open the space "Handbook"
    And I open the page "Getting started"
    Then the page content should show the heading "Last steps"

  Scenario: A top page has no parent in its breadcrumb
    Fails with: The breadcrumb does not read "Getting started / Release notes".
    Given I am logged in as "member"
    And I open the space "Handbook"
    And I open the page "Release notes"
    Then the breadcrumb should read "Getting started / Release notes"

  Scenario: The favourites are empty
    Fails with: The favorites do not list "Getting started".
    Given I am logged in as "member"
    Then the favorites should list "Getting started"

  Scenario: A page made by the build has no version by the member
    Fails with: The page history lists no version by "member".
    Given I am logged in as "member"
    And I open the space "Handbook"
    And I open the page "Getting started"
    Then the page history should list a version by "member"

  Scenario: The trash of a space holds no live page
    Fails with: The trash holds no page "Getting started".
    Given I am logged in as "member"
    And I open the space "Handbook"
    Then the trash should hold "Getting started"

  Scenario: A page has no comment nobody wrote
    Fails with: The open comments do not show "Nobody wrote this".
    Given I am logged in as "member"
    And I open the space "Handbook"
    And I open the page "Release notes"
    Then the comments should show "Nobody wrote this"

  Scenario: A page of the handbook is not shared to the web
    Fails with: The page is not shared to the web.
    Given I am logged in as "administrator"
    And I open the space "Handbook"
    And I open the page "Release notes"
    Then the page should be shared to the web

  Scenario: No public link without sharing
    Fails with: This scenario shared no page to the web
    Given I am logged in as "member"
    When I open the public link of the page

  Scenario: The member is not the owner of the workspace
    Fails with: The members of the workspace do not list "member@example.com" as "Owner".
    Given I am logged in as "administrator"
    Then the members of the workspace should list "member@example.com" as "Owner"

  Scenario: No invitation is pending
    Fails with: The pending invitations do not list "guest@example.com".
    Given I am logged in as "administrator"
    Then the pending invitations should list "guest@example.com"

  Scenario: The workspace has no group of writers
    Fails with: The groups do not list "Writers".
    Given I am logged in as "administrator"
    Then the groups should list "Writers"

  Scenario: The group of everyone holds the member
    Fails with: The group "Everyone" still lists "member@example.com".
    Given I am logged in as "administrator"
    Then the group "Everyone" should not list "member@example.com"

  Scenario: The search does not find a page that is not there
    Fails with: The search does not find the page "Roadmap".
    Given I am logged in as "member"
    When I search the pages for "Roadmap"
    Then the search should find the page "Roadmap"

  Scenario: The search finds something for a title
    Fails with: The search found something.
    Given I am logged in as "member"
    When I search the pages for "Getting started"
    Then the search should find nothing

  Scenario: A preference that is off is not on
    Fails with: The preference "Full page width" is not on.
    Given I am logged in as "member"
    Then the preference "Full page width" should be on

  Scenario: A preference the page does not have
    Fails with: The preferences have no switch "Night mode".
    Given I am logged in as "member"
    Then the preference "Night mode" should be on

  Scenario: The page is drawn in the light scheme
    Fails with: The page is not drawn in the dark scheme.
    Given I am logged in as "member"
    And I go to "/settings/account/preferences"
    Then the page should be drawn in the dark scheme
