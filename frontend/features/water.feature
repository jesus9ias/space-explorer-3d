@sim
Feature: Water and turbines

  @WAT-01
  Scenario: Turbines replace thrusters in water
    Given a lander underwater with 50 fuel and 100 battery
    When the player holds Space for 1 second
    Then battery has dropped by 6 units
    And fuel has not changed
    And the active propulsion is turbines

  @WAT-02
  Scenario: Thrusters return above the surface
    Given a lander rising through the water surface with Space held
    When the lander is above the surface
    Then the active propulsion is thrusters
    And fuel is being used

  @WAT-03
  Scenario: The lander sinks slowly with no input
    Given a lander underwater with no input
    When 2 seconds pass
    Then the lander has sunk
    And no battery has been used

  @WAT-04
  Scenario: The battery recharges only out of the water
    Given a lander with 50 battery
    When it stays underwater for 2 seconds with no input
    Then the battery is 50
    When it stays out of the water for 2 seconds
    Then the battery is 53

  @WAT-05
  Scenario: Wind does not act underwater
    Given a lander underwater on a level with strong wind and no input
    When 3 seconds pass
    Then the lander has not moved horizontally

  @WAT-06
  Scenario: Empty battery on the lake bed strands the lander
    Given a lander on a lake bed with 0 battery
    When 3 seconds pass
    Then the mission state is FAILED with the cause "battery"

  @WAT-07
  Scenario: A hard hit on the lake bed costs HP
    Given a lander underwater falling at 15 m/s just above the lake bed
    When it reaches the bottom
    Then the lander loses 1 HP

  @WAT-08
  Scenario: Lava destroys the lander
    Given a mission on a level with a lava liquid
    When the lander touches the lava
    Then the mission state is EXPLODING

  @WAT-09
  Scenario: Acid drains the battery twice as fast
    Given a lander submerged in acid with 100 battery
    When the player holds Space for 1 second
    Then battery has dropped by 12 units

  @WAT-10
  Scenario: Water with no turbines strands the lander
    Given a mission on a level with water, with turbines not available
    When the lander enters the water
    Then the player's input gives no propulsion
    And 3 seconds after reaching the bed the mission state is FAILED
