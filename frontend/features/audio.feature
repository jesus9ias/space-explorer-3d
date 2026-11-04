Feature: Music and sound

  @sim @AUD-01
  Scenario Outline: Events produce sound cues
    When the event <event> happens
    Then the cue "<cue>" is requested

    Examples:
      | event                   | cue          |
      | collision with asteroid | crash        |
      | shield absorbs a hit    | deflect      |
      | exploded                | explosion    |
      | soft landing            | land_soft    |
      | hard landing            | land_hard    |
      | lifted off              | ignition     |
      | submerged               | splash       |
      | surfaced                | surface      |
      | mineral collected       | collect      |
      | mineral exposed         | expose       |
      | radar pulse             | radar        |

  @sim @AUD-02
  Scenario Outline: Loops follow their state
    Given a mission where <state>
    Then the loop "<loop>" is active

    Examples:
      | state                     | loop      |
      | thrusters are firing      | thrusters |
      | turbines are running      | turbines  |
      | the laser is firing       | laser     |
      | the lander is underwater  | underwater |

  @sim @AUD-03
  Scenario: Loops stop with their state
    Given the thrusters are firing
    When the player releases Space
    Then the thrusters loop is not active

  @sim @AUD-04
  Scenario: An explosion stops every loop
    Given the thrusters and wind loops are active
    When the lander explodes
    Then no loop is active
    And the explosion cue is requested

  @sim @AUD-05
  Scenario: Warnings are rate-limited
    Given fuel is low
    When 2 seconds pass
    Then the warning cue is requested at most once

  @sim @AUD-06
  Scenario: The campaign has varied music
    Then every level names a track that exists in the catalog
    And at least 5 different tracks are used across the 12 levels

  @ui @AUD-07
  Scenario: The level's track plays in the mission
    Given a level with the track "ice"
    When the player chooses Launch
    Then the track "ice" plays

  @ui @AUD-08
  Scenario: Different levels can sound different
    Given level 1 and level 2 have different tracks
    When the player plays one and then the other
    Then the music changes

  @ui @AUD-09
  Scenario: Pause suspends all audio
    Given a mission with music and loops playing
    When the player pauses
    Then all audio is suspended
    When the player continues
    Then the music and the loops of the current state resume

  @ui @AUD-10
  Scenario: Volumes are separate and remembered
    When the player sets music to 0 and keeps effects on
    Then music is silent and effects still play
    And the settings are the same after a reload

  @ui @AUD-11
  Scenario: Missing audio does not break the game
    Given the audio files cannot be loaded
    When a mission is played
    Then it works normally with no visible error
