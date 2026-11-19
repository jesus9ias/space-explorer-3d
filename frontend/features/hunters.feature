@sim
Feature: Orbit variety and hunters

  @HUN-01
  Scenario: A level's mix gives asteroids of its kinds
    Given a level whose asteroid mix has only shards
    When the orbit starts
    Then every asteroid is a shard, stretched along its own axis

  @HUN-02
  Scenario: A shard hits along its length
    Given a mission in ORBIT with 3 HP and a shard lying across the lander's path
    When the tip of the shard reaches the lander
    Then the lander has 2 HP

  @HUN-03
  Scenario: Pebbles close faster than the orbit
    Given a level whose asteroid mix has only pebbles
    When the orbit starts
    Then every asteroid closes on the lander faster than the forward speed

  @HUN-04
  Scenario: A pirate with no aggression keeps its course
    Given an orbit with aggression 0 and a pirate 100 units ahead
    When the lander moves right for 1 second
    Then the pirate's heading has not turned

  @HUN-05
  Scenario: A hunting pirate turns toward the lander
    Given an orbit with aggression 1 and a pirate 100 units ahead
    When the lander moves right for 1 second
    Then the pirate has turned toward the lander's way, by at most its turn rate

  @HUN-06
  Scenario: A late dodge beats a hunting pirate
    Given an orbit with aggression 1 and a pirate 25 units ahead
    When the lander moves right for half a second
    Then the pirate's heading has not turned

  @HUN-07
  Scenario: A hunting fighter leads its aim
    Given an orbit with aggression 1 and a fighter holding ahead of a lander moving right
    When the fighter's cooldown ends
    Then it locks a point to the right of the lander, on its way

  @HUN-08
  Scenario: A fierce fighter fires a fan
    Given an orbit with aggression 1 and a fighter about to fire
    When its charge ends
    Then it fires 3 bolts, 6 units apart on X

  @HUN-09
  Scenario: A fierce fighter dives at the end of its life
    Given an orbit with aggression 1 and a fighter at the end of its life
    When it reaches its maximum life
    Then it dives at the lander instead of leaving
    And a FighterDiving event is emitted
