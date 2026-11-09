Feature: Loadout

  @ui @LOA-01
  Scenario: The briefing lets the player equip owned modules
    Given storage holds 4 modules
    When the player opens a briefing
    Then those modules can be equipped in 3 slots
    And a fourth cannot be added

  @ui @LOA-02
  Scenario: Resources reflect the loadout
    Given a briefing for a level with 60 fuel
    When the player equips fuel_tank_1
    Then the briefing shows 75 fuel

  @ui @LOA-03
  Scenario: Recommended modules are marked
    Given a level that recommends gyro, and a player who owns it
    When the briefing opens
    Then gyro is marked as recommended

  @ui @LOA-04
  Scenario: A mission can start with an empty loadout
    Given a player with an empty loadout
    When the player chooses Launch
    Then the mission starts

  @ui @LOA-05
  Scenario: The loadout is remembered
    Given a player who launched with gyro equipped
    When the player opens another briefing
    Then gyro is still equipped

  @sim @LOA-06
  Scenario: Same-family modules stack
    Given a level with 60 fuel
    When a mission starts with fuel_tank_1 and fuel_tank_2
    Then the mission starts with 100 fuel

  @sim @LOA-07
  Scenario: Every level can be completed with no modules
    Given the reference pilot with an empty loadout
    When it plays each of the 24 levels
    Then it completes all of them
