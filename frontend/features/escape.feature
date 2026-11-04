@sim
Feature: Escape and mission end

  @ESC-01
  Scenario: The last mineral starts the escape
    Given a mission in SURFACE with one required mineral left
    When the mineral is collected
    Then the mission state is ESCAPE

  @ESC-02
  Scenario: Reaching the altitude with everything completes the mission
    Given a mission in ESCAPE
    When the lander reaches the escape altitude
    Then the mission state is COMPLETE

  @ESC-03
  Scenario: Leaving early aborts the mission
    Given a mission in SURFACE with 1 of 3 minerals in cargo
    When the lander reaches the escape altitude
    Then the mission state is ABORTED
    And the result reports 1 of 3 minerals

  @ESC-04
  Scenario: The escape is not armed during entry
    Given a mission that has just entered DESCENT
    When the player holds Space for 6 seconds and rises above the start altitude
    Then the mission state is still DESCENT

  @ESC-05
  Scenario: The escape arms after a real descent
    Given a mission in DESCENT that has dropped 100 metres below the start altitude
    When the lander climbs back to the start altitude
    Then the mission state is ABORTED

  @ESC-06
  Scenario: A warning appears before an early escape
    Given a mission in SURFACE with minerals missing
    When the lander climbs within 200 metres of the escape altitude
    Then an early-escape warning event reports the metres left

  @ESC-07
  Scenario: No warning with everything on board
    Given a mission in ESCAPE
    When the lander climbs within 200 metres of the escape altitude
    Then no early-escape warning is emitted

  @ESC-08
  Scenario: Optional items are not needed to complete
    Given a mission with all required minerals and an uncollected optional item
    When the lander reaches the escape altitude
    Then the mission state is COMPLETE

  @ESC-09
  Scenario Outline: Damage to zero explodes the lander
    Given a mission in <state> with 1 HP
    When the lander takes damage from <cause>
    Then the mission state is EXPLODING
    And after 2.2 seconds the mission state is FAILED

    Examples:
      | state   | cause        |
      | ORBIT   | an asteroid  |
      | ORBIT   | a pirate     |
      | SURFACE | hard landing |

  @ESC-10
  Scenario: Running out of fuel does not explode the lander
    Given a parked lander with 0 fuel
    When the stranded timeout passes
    Then the mission state is FAILED
    And no Exploded event was emitted
