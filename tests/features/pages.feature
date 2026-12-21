Feature: Pages
  As a writer of the handbook
  I want to write pages, arrange them and put them away
  So that the handbook says what the team knows

  Background:
    Given I am logged in as "administrator"
    And I open the space "Handbook"

  Scenario: A page of the handbook reads as written
    When I open the page "Getting started"
    Then the page title should be "Getting started"
    And the page content should show "Welcome to the handbook."
    And the page content should show the heading "First steps"
    When I expand the page "Getting started" in the page tree
    And I open the page "Install"
    Then the breadcrumb should read "Getting started / Install"
    And the page content should show "Install the tools the team uses."

  Scenario: A page is written, renamed, put in the trash, restored and deleted
    When I create the page "webship-test page"
    And I add the paragraph "Hello from a test." to the page content
    And I add the heading "webship-test section" to the page content
    And I add the list "first, second" to the page content
    Then the page content should show "Hello from a test."
    And the page content should show the heading "webship-test section"
    When I create the page "webship-test child" under "webship-test page"
    Then the breadcrumb should read "webship-test page / webship-test child"
    When I open the page "webship-test page"
    And I change the page title to "webship-test renamed"
    And I reload the page
    Then the page title should be "webship-test renamed"
    And the page content should show "Hello from a test."
    When I move the page to the trash
    Then I should see the notice "Page moved to trash"
    And the page tree should not show "webship-test renamed"
    And the trash should hold "webship-test renamed"
    When I restore the page "webship-test renamed" from the trash
    Then the page tree should show "webship-test renamed"
    When I open the page "webship-test renamed"
    And I move the page to the trash
    And I delete the page "webship-test renamed" from the trash for good
    Then the trash should not hold "webship-test renamed"

  Scenario: A page is a favourite for a while
    When I open the page "Release notes"
    And I choose "Add to favorites" from the page actions
    Then the favorites should list "Release notes"
    When I open the space "Handbook"
    And I open the page "Release notes"
    And I choose "Remove from favorites" from the page actions
    Then the favorites should not list "Release notes"

  Scenario: A page keeps its history
    When I create the page "webship-test history"
    And I add the paragraph "A first version." to the page content
    And I open the page "Release notes"
    And I open the page "webship-test history"
    Then the page history should list a version by "administrator" within 150 seconds
    And the page history should not list a version by "member"
    When I move the page to the trash
    And I delete the page "webship-test history" from the trash for good

  Scenario: A page moves to another space
    When I create the page "webship-test moved"
    And I move the page to the space "General"
    And I open the space "General"
    Then the page tree should show "webship-test moved"
    When I open the page "webship-test moved"
    And I move the page to the trash
    And I delete the page "webship-test moved" from the trash for good
    And I open the space "Handbook"
    Then the page tree should not show "webship-test moved"
