Feature: Spaces
  As the owner of the workspace
  I want to keep pages in spaces with their own members
  So that each team finds its own pages

  Background:
    Given I am logged in as "administrator"

  Scenario: The spaces of the workspace and the page tree of one
    Then the list of spaces should show "Handbook"
    And the list of spaces should show "General"
    When I open the space "Handbook"
    Then the page tree should show "Getting started"
    And the page tree should show "Release notes"
    And the page tree should not show "Install"
    When I expand the page "Getting started" in the page tree
    Then the page tree should show "Install"
    And the members of the space should list "Everyone" as "Can edit"

  Scenario: The form of a new space checks what it is given
    When I try to create the space "x" with the slug "-x"
    Then the field "Space name" should show the error "Too small"
    And the field "Space slug" should show the error "must start with a letter or number"

  Scenario: A space is made, given members, and deleted
    When I create the space "webship-test space" with the slug "webship-test-space" and the description "Made by a test"
    Then I should see the notice "Space created successfully"
    When I add "Everyone" to the members of the space as "Can view"
    Then the members of the space should list "Everyone" as "Can view"
    When I remove "Everyone" from the members of the space
    Then the members of the space should not list "Everyone"
    When I move the space to the trash
    Then the list of spaces should not show "webship-test space"
    And the trash of spaces should hold "webship-test space"
    When I delete the space "webship-test space" from the trash for good
    Then the trash of spaces should not hold "webship-test space"
