@ui
Feature: Checkpoint after the orbit

  @CHK-01
  Scenario: A failure on the planet offers a retry from the atmosphere
    Given a mission that has entered the atmosphere
    When the lander is destroyed on the planet
    Then the failure screen offers Retry from the atmosphere as its primary button
    And it also offers Restart and Back to missions

  @CHK-02
  Scenario: The retry skips the launch and the orbit
    Given a mission that has entered the atmosphere with 2 HP and 30 seconds on its clock
    And the lander has collected a mineral and dug a crater before it was destroyed
    When the player chooses Retry from the atmosphere
    Then the mission is in ENTRY with 2 HP and 30 seconds on its clock
    And its cargo is empty and it has no craters

  @CHK-03
  Scenario: R retries from the atmosphere
    Given a failed mission with a checkpoint
    When the player presses R
    Then the mission is in ENTRY

  @CHK-04
  Scenario: The checkpoint stays through retries
    Given a failed mission with a checkpoint
    When the player chooses Retry from the atmosphere
    And the lander is destroyed on the planet
    Then the failure screen offers Retry from the atmosphere as its primary button

  @CHK-05
  Scenario: A failure in orbit offers no retry
    Given a mission in orbit
    When the lander is destroyed in orbit
    Then the failure screen offers Restart as its primary button
    And it does not offer Retry from the atmosphere

  @CHK-06
  Scenario: Restart clears the checkpoint
    Given a failed mission with a checkpoint
    When the player chooses Restart
    And the lander is destroyed in orbit
    Then the failure screen does not offer Retry from the atmosphere

  @CHK-07
  Scenario: An early escape offers no retry
    Given a mission that has entered the atmosphere
    When the lander escapes with required minerals missing
    Then the result screen does not offer Retry from the atmosphere
