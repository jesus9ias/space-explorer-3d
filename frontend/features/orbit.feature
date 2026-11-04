@sim
Feature: Orbit

  @ORB-01
  Scenario: Departure leads to orbit
    Given a new mission
    When 3 seconds pass
    Then the mission state is ORBIT

  @ORB-02
  Scenario Outline: Movement input moves the lander
    Given a mission in ORBIT with the lander at the center
    When the input is "<input>" for 1 second
    Then the lander has moved toward "<direction>"

    Examples:
      | input     | direction |
      | moveX +1  | right     |
      | moveX -1  | left      |
      | moveY +1  | up        |
      | moveY -1  | down      |

  @ORB-03
  Scenario: There is no invisible wall
    Given a mission in ORBIT
    When the player holds move right for 10 seconds
    Then the lander's X position keeps increasing during the whole time

  @ORB-04
  Scenario: Flying sideways does not escape the field
    Given a mission in ORBIT
    When the player holds move right for 20 seconds
    Then all asteroids stay within the field limits around the lander

  @ORB-05
  Scenario: A collision costs HP and pushes the lander away
    Given a mission in ORBIT with 3 HP
    When an asteroid reaches the lander
    Then the lander has 2 HP
    And the lander receives knockback away from the asteroid
    And the lander is invulnerable for 1.5 seconds
    And a Damaged event is emitted

  @ORB-06
  Scenario: No damage while invulnerable
    Given a mission in ORBIT with the lander invulnerable
    When an asteroid reaches the lander
    Then the lander's HP does not change

  @ORB-07
  Scenario: Pirates also cause damage
    Given a mission in ORBIT with 3 HP
    When a pirate ship reaches the lander
    Then the lander has 2 HP

  @ORB-08
  Scenario: A shield absorbs a collision
    Given a mission in ORBIT with the module shield_1 equipped and 3 HP
    When an asteroid reaches the lander
    Then the lander has 3 HP
    And the shield has 0 charges
    When another asteroid reaches the lander after the invulnerability ends
    Then the lander has 2 HP

  @ORB-09
  Scenario: Boost shortens the orbit
    Given two missions in ORBIT on the same seed
    When one holds boost and the other does not
    Then the boosted mission reaches the distance goal in about half the time

  @ORB-10
  Scenario: Reaching the goal starts the descent
    Given a mission in ORBIT at 99 percent of the distance goal
    When the goal is reached
    Then the mission state is ENTRY
    And the lander is at the start altitude

  @ORB-11
  Scenario: Orbit does not use fuel
    Given a mission in ORBIT with full fuel
    When the player flies for 10 seconds
    Then the fuel is still full
