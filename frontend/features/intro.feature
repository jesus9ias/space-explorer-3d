@ui
Feature: Story intro

  @INT-01
  Scenario: The intro shows on the first visit
    Given a new save
    When the game loads
    Then the intro start screen shows a title, Begin and Skip

  @INT-02
  Scenario: Begin starts the story and marks it as seen
    Given the intro start screen
    When the player presses Begin
    Then the first paragraph shows
    And music attempts to play
    And the save records the intro as seen

  @INT-03
  Scenario: Skip does not mark it as seen
    Given the intro start screen
    When the player presses Skip
    Then the level selector shows
    When the game is reloaded
    Then the intro shows again

  @INT-04
  Scenario: The intro does not repeat once seen
    Given a save where the intro was seen
    When the game loads
    Then the level selector shows directly

  @INT-05
  Scenario: Paragraphs auto-advance
    Given the story is on paragraph 1
    When the paragraph duration passes
    Then paragraph 2 shows

  @INT-06
  Scenario Outline: Scenes follow the story
    When the story reaches paragraph <p>
    Then the active scene is "<scene>"

    Examples:
      | p | scene     |
      | 1 | city      |
      | 2 | city      |
      | 3 | departure |
      | 4 | departure |
      | 5 | approach  |
      | 6 | approach  |

  @INT-07
  Scenario: The story ends in the level selector
    Given the story is on the last paragraph
    When the paragraph duration passes
    Then the overlay dissolves
    And the music fades out
    And the level selector shows

  @INT-08
  Scenario: Mute
    Given the story is playing with music
    When the player presses the mute toggle
    Then the music is muted and the story continues

  @INT-09
  Scenario: A missing audio file does not break the intro
    Given the audio file cannot be loaded
    When the player presses Begin
    Then the story runs normally with no visible error

  @INT-10
  Scenario: Replay
    Given the level selector and no mission running
    When the player presses Replay intro
    Then the intro start screen shows

  @INT-11
  Scenario: Replay is not available during a mission
    Given a mission in progress
    Then the Replay intro control is not shown

  @INT-12
  Scenario: Reduced motion
    Given the system prefers reduced motion
    When the intro plays
    Then decorative animation is disabled
    And all paragraphs still show

  @INT-13
  Scenario: The story follows the language
    Given the language is Spanish
    When the story plays
    Then the paragraphs are in Spanish
