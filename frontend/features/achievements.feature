Feature: Achievements

  @sim @ACH-01
  Scenario: An achievement unlocks when its condition is met
    Given the achievement first_steps is locked
    When level 1 is completed
    Then first_steps is unlocked

  @sim @ACH-02
  Scenario: Failed runs do not grant achievements
    Given a mission that lands with impact under 2 m/s and later ends in FAILED
    Then feather is still locked

  @sim @ACH-03
  Scenario: Explosions count across failed runs
    Given a save with 9 explosions
    When the lander explodes
    Then boom is unlocked

  @sim @ACH-04
  Scenario: Returning for an item
    Given level 1 was completed before
    When the player replays level 1 and commits an item
    Then returning is unlocked

  @ui @ACH-05
  Scenario: A toast announces an achievement
    When an achievement unlocks
    Then a toast shows its name

  @ui @ACH-06
  Scenario: Hidden achievements stay hidden
    Given hopper is locked
    When the player opens Achievements
    Then it shows as "???"
