@ui
Feature: Input handling

  @INP-01
  Scenario: Losing focus releases keys and pauses
    Given a mission in progress with the player holding move right
    When the window loses focus
    Then no movement key is considered held
    And the mission is paused

  @INP-02
  Scenario: Arrow keys do not scroll the page
    Given a mission in progress
    When the player presses an arrow key or Space
    Then the page does not scroll

  @INP-03
  Scenario: Key repeat does not count as a new press
    Given a parked lander
    When the Space key auto-repeats while held
    Then only one hop happens

  @INP-04
  Scenario: R does not restart a live mission
    Given a mission in progress
    When the player presses R
    Then the mission continues

  @INP-05
  Scenario: Touch controls on touch devices
    Given a touch device
    When a mission starts
    Then the on-screen controls are visible
    And they drive the same actions as the keyboard

  @INP-06
  Scenario: Escape opens the pause menu
    Given a mission in progress
    When the player presses Escape
    Then the mission is paused
    And the options Continue, Restart and Exit to missions are shown

  @INP-07
  Scenario: Exit from pause saves nothing
    Given a paused mission with a mineral in cargo
    When the player chooses Exit to missions
    Then the level selector shows
    And storage has not changed

  @INP-08
  Scenario: Restart from pause resets the mission
    Given a paused mission with a mineral in cargo and a crater dug
    When the player chooses Restart
    Then a new mission starts with empty cargo and no craters

  @INP-09
  Scenario Outline: Both key sets give the same input
    Given a mission in progress
    When the player holds "<key>"
    Then the input frame has <input>

    Examples:
      | key        | input    |
      | KeyD       | moveX +1 |
      | ArrowRight | moveX +1 |
      | KeyA       | moveX -1 |
      | ArrowLeft  | moveX -1 |
      | KeyW       | moveY +1 |
      | ArrowUp    | moveY +1 |
      | KeyS       | moveY -1 |
      | ArrowDown  | moveY -1 |

  @INP-10
  Scenario: A paused mission does not advance
    Given a live mission that is paused
    When 10 seconds of real time pass
    Then the mission time and the lander's state are unchanged
