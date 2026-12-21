Feature: Sharing a page to the web
  As a writer
  I want to share a page with a public link and stop again
  So that people outside the workspace can read it while it is shared

  Scenario: A shared page is read by a visitor until sharing stops
    Given I am logged in as "administrator"
    And I open the space "Handbook"
    When I create the page "webship-test shared"
    And I add the paragraph "Seen by visitors." to the page content
    Then the app should have stored "Seen by visitors." in the page
    When I share the page to the web
    Then the page should be shared to the web
    When I log out
    And I open the public link of the page
    Then I should see the shared page "webship-test shared"
    And the page content should show "Seen by visitors."
    When I log in as "administrator"
    And I open the space "Handbook"
    And I open the page "webship-test shared"
    And I stop sharing the page to the web
    Then the page should not be shared to the web
    When I open the public link of the page
    Then I should not see the shared page "webship-test shared"
    When I open the space "Handbook"
    And I open the page "webship-test shared"
    And I move the page to the trash
    And I delete the page "webship-test shared" from the trash for good
