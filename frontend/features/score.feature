Feature: Score and leaderboard

  @sim @SCO-01
  Scenario: The score formula
    Given a completed mission with 2 minerals, 1 item, 40 percent fuel, 3 HP, 150 seconds and a par of 180
    Then the score is 2450

  @sim @SCO-02
  Scenario: Time past par gives no negative bonus
    Given a completed mission finished 60 seconds over par
    Then the time bonus is 0

  @sim @SCO-03
  Scenario Outline: Stars
    Given a completed mission <time> par with <hp> HP lost
    Then it earns <stars> stars

    Examples:
      | time  | hp | stars |
      | over  | 0  | 1     |
      | under | 2  | 2     |
      | under | 0  | 3     |

  @sim @SCO-04
  Scenario: Best results update only when beaten
    Given a level with a best score of 3000 and a best time of 100 seconds
    When a run completes with a score of 2500 and a time of 90 seconds
    Then the best score is 3000
    And the best time is 90 seconds

  @sim @SCO-05
  Scenario: Failed runs are not recorded
    Given a mission ending in FAILED
    Then the top runs and best results have not changed

  @sim @SCO-06
  Scenario: The top runs list keeps the best 10
    Given 10 top runs with a lowest score of 2000
    When a run completes with a score of 2100
    Then the list has 10 runs
    And the 2000 run is gone

  @sim @SCO-07
  Scenario: The campaign total adds best scores per level
    Given best scores of 2000 on level 1 and 3000 on level 2
    Then the campaign total is 5000

  @ui @SCO-08
  Scenario: The result screen explains the score
    Given a completed mission
    Then the result screen shows each score component, the total and the stars
    And it marks new records

  @ui @SCO-09
  Scenario: The leaderboard screen
    Given a save with results
    When the player opens the leaderboard
    Then it shows results by level, the top runs and the campaign total
