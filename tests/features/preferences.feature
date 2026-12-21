Feature: Preferences
  As a person of the workspace
  I want to set how the wiki looks to me
  So that it reads the way I like

  Scenario: A preference is turned on and off again
    Given I am logged in as "member"
    When I turn on the preference "Full page width"
    Then the preference "Full page width" should be on
    When I turn off the preference "Full page width"
    Then the preference "Full page width" should be off

  Scenario: The colour theme
    Given I am logged in as "member"
    When I choose the "Dark" theme
    Then the page should be drawn in the dark scheme
    When I choose the "Light" theme
    Then the page should be drawn in the light scheme
