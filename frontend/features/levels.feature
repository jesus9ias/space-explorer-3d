Feature: Level selection

  @sim @LVL-01
  Scenario: A new player has only level 1
    Given a new save
    Then level 1 is unlocked
    And level 2 is locked

  @sim @LVL-02
  Scenario: Completing a level unlocks the next
    Given a save where level 2 is locked
    When level 1 is completed
    Then level 2 is unlocked

  @sim @LVL-03
  Scenario: Failing does not unlock
    Given a save where level 2 is locked
    When a mission on level 1 ends in FAILED
    Then level 2 is still locked

  @sim @LVL-04
  Scenario: Aborting does not unlock
    Given a save where level 2 is locked
    When a mission on level 1 ends in ABORTED
    Then level 2 is still locked

  @ui @LVL-05
  Scenario: A locked card has info but no play button
    Given level 2 is locked
    When the level selector shows
    Then the level 2 card shows a lock and an info button
    And it has no play button

  @ui @LVL-06
  Scenario: The dossier opens for locked levels too
    Given level 5 is locked
    When the player opens its info
    Then the dossier shows the code, name, distance, mass, gravity and three lore paragraphs

  @ui @LVL-07
  Scenario: A card shows best results
    Given level 1 has a best score of 2450, a best time of 150 seconds and 2 stars
    When the level selector shows
    Then the level 1 card shows those results

  @ui @LVL-08
  Scenario: The internal id is never displayed
    When the level selector shows
    Then no numeric level id is visible

  @sim @LVL-09
  Scenario: Completing a tool level unlocks the tool everywhere
    Given a save with no tools
    When level 3 is completed
    Then the tools "turbines" and "laser" are unlocked
    And a mission on level 1 has the laser available

  @ui @LVL-10
  Scenario: Completing the last level congratulates the player
    Given level 12 has never been completed
    When level 12 is completed
    Then a congratulations screen is shown

  @ui @LVL-11
  Scenario: Next planet continues the campaign
    Given the result screen of level 3 after completion
    When the player chooses Next planet
    Then the briefing of level 4 is shown
