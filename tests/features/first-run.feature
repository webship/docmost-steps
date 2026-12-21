@first-run
Feature: Setting up a new workspace
  As the first person on a new instance
  I want to set up the workspace and its owner
  So that my team can write in it

  Scenario: The setup form says what it needs
    Given I go to "/setup/register"
    When I press "Create workspace"
    Then the field "Your Name" should show the error "Name is required"
    And the field "Your Email" should show the error "Email is required"
    And the field "Password" should show the error "Password must be at least 8 characters"

  Scenario: The owner sets up the workspace
    When I set up the workspace "Webship Wiki" as "administrator"
    Then I should be logged in as "administrator"
    And the list of spaces should show "General"
