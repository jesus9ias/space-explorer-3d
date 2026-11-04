@sim
Feature: Flight and landing

  @FLT-01
  Scenario Outline: The fall depends on gravity
    Given a mission in DESCENT on a level with gravity <g>
    When 5 seconds pass with no input
    Then the fall distance is greater on higher gravity

    Examples:
      | g   |
      | 0.5 |
      | 1.6 |

  @FLT-02
  Scenario: Thrust burns fuel and slows the fall
    Given a mission in DESCENT falling at 40 m/s
    When the player holds Space for 2 seconds
    Then the vertical speed is lower than 40 m/s
    And fuel has dropped by 4 units

  @FLT-03
  Scenario: Sideways movement burns less fuel
    Given a mission in DESCENT
    When the player holds move right for 2 seconds
    Then fuel has dropped by 1 unit

  @FLT-04
  Scenario: Wind pushes an airborne lander
    Given a mission in DESCENT on a level with wind
    When 5 seconds pass with no input
    Then the lander has moved horizontally
    And the movement follows the wind direction

  @FLT-05
  Scenario: A soft landing is safe
    Given a mission falling at 8 m/s just above the ground with 3 HP
    When the lander touches the ground
    Then the lander is parked
    And the lander has 3 HP
    And the mission state is SURFACE

  @FLT-06
  Scenario: A hard landing costs 1 HP
    Given a mission falling at 18 m/s just above the ground with 3 HP
    When the lander touches the ground
    Then the lander is parked
    And the lander has 2 HP

  @FLT-07
  Scenario: A crash destroys the lander at any HP
    Given a mission falling at 46 m/s just above the ground with 3 HP
    When the lander touches the ground
    Then the mission state is EXPLODING

  @FLT-08
  Scenario: Sideways speed counts toward the impact
    Given a mission falling at 8 m/s with 20 m/s of sideways speed just above the ground
    When the lander touches the ground
    Then the impact is about 12.8 m/s
    And the lander loses 1 HP

  @FLT-09
  Scenario: The lander cannot drive
    Given a parked lander
    When the player holds move right for 2 seconds
    Then the lander has not moved
    And no fuel has been used
    And a "cannot drive" hint event is emitted

  @FLT-10
  Scenario: A parked lander ignores the wind
    Given a parked lander on a level with strong wind
    When 5 seconds pass
    Then the lander has not moved

  @FLT-11
  Scenario: Pressing Space hops
    Given a parked lander with 50 fuel
    When the player presses Space
    Then the lander is airborne with an upward speed of 10 m/s
    And fuel has dropped by 2 units

  @FLT-12
  Scenario: Holding Space through touchdown does not bounce
    Given a lander braking with Space held just above the ground
    When the lander touches the ground with Space still held
    Then the lander stays parked for the next 60 steps
    And no fuel is used while parked

  @FLT-13
  Scenario: Steering works in the air
    Given a lander airborne after a hop
    When the player holds move forward for 2 seconds
    Then the lander has moved forward

  @FLT-14
  Scenario: With no fuel the thrusters stop
    Given a lander in the air with 0 fuel
    When the player holds Space
    Then the vertical speed keeps growing downward

  @FLT-15
  Scenario: Stranded on the ground after the timeout
    Given a parked lander with 0 fuel
    When 3 seconds pass
    Then the mission state is FAILED with the cause "stranded"

  @FLT-16
  Scenario: Determinism
    Given two missions with the same level, seed and input sequence
    When both run for 2 minutes of simulation
    Then their final states are identical
