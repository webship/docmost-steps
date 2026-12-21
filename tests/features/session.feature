Feature: Signing in and out
  As a person of the workspace
  I want to sign in with my email address and sign out again
  So that only the people of the workspace read it

  Scenario: The owner signs in and out
    Given I am logged in as "administrator"
    Then I should be logged in as "administrator"
    When I log out
    Then I should not be logged in

  Scenario: A wrong password is refused
    When I try to log in with the email "administrator@example.com" and the password "not-the-password"
    Then the login should be refused with "Email or password does not match"
    And I should not be logged in

  Scenario: A member signs in
    Given I am logged in as "member"
    Then I should be logged in as "member"
    And I should not be logged in as "administrator"
