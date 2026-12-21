Feature: Comments
  As a reader of a page
  I want to comment on it and see the answers
  So that questions are settled next to the text

  Scenario: A comment is answered, resolved, reopened and deleted
    Given I am logged in as "administrator"
    And I open the space "Handbook"
    When I create the page "webship-test comments"
    And I add the comment "webship-test comment"
    Then the comments should show "webship-test comment"
    When I reply "webship-test reply" to the comment "webship-test comment"
    Then the comments should show "webship-test reply"
    When I resolve the comment "webship-test comment"
    Then the open comments should not show "webship-test comment"
    And the resolved comments should show "webship-test comment"
    When I reopen the comment "webship-test comment"
    Then the open comments should show "webship-test comment"
    When I delete the comment "webship-test comment"
    Then I should see the notice "Comment deleted successfully"
    And the comments should not show "webship-test comment"
    When I move the page to the trash
    And I delete the page "webship-test comments" from the trash for good

  Scenario: A member comments on a page of the handbook and takes it back
    Given I am logged in as "member"
    And I open the space "Handbook"
    When I open the page "Release notes"
    And I add the comment "webship-test question"
    Then the comments should show "webship-test question"
    When I delete the comment "webship-test question"
    Then the comments should not show "webship-test question"
