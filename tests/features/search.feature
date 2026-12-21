Feature: Search
  As a reader
  I want to search the pages
  So that I find a page without knowing where it is

  Scenario: The search finds pages by their title, and nothing for words no page holds
    Given I am logged in as "member"
    When I search the pages for "Getting started"
    Then the search should find the page "Getting started"
    And the search should not find the page "Release notes"
    When I search the pages for "Release"
    Then the search should find the page "Release notes"
    When I search the pages for "zzqqxx"
    Then the search should find nothing
