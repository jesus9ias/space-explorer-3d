@sim
Feature: Minerals and tools

  @MIN-01
  Scenario: A surface mineral is collected by contact
    Given a surface mineral 2 metres from the lander
    When one step passes
    Then the mineral is in cargo
    And a MineralCollected event is emitted

  @MIN-02
  Scenario: An airborne lander can collect by contact
    Given a lander flying through a surface mineral
    When it comes within the contact radius
    Then the mineral is in cargo

  @MIN-03
  Scenario: An underwater mineral is collected by contact
    Given a lander on a lake bed 2 metres from an underwater mineral
    When one step passes
    Then the mineral is in cargo

  @MIN-04
  Scenario: A buried mineral cannot be collected before it is exposed
    Given a parked lander directly above a buried mineral that is not exposed
    When 1 second passes
    Then the mineral is not in cargo

  @MIN-05
  Scenario: A buried mineral is not on the compass before detection
    Given a level whose only remaining mineral is buried and not detected
    Then the compass shows "use radar"

  @MIN-06
  Scenario: Radar out of range reports only the distance
    Given a buried mineral 92 metres from the lander
    When the player presses Q
    Then a radar event reports about 90 metres
    And the mineral is not detected

  @MIN-07
  Scenario: Radar in range locates the mineral
    Given a buried mineral 30 metres from the lander
    When the player presses Q
    Then the mineral is detected
    And a beacon shows for 6 seconds
    And the compass points at the mineral

  @MIN-08
  Scenario: Radar has a cooldown
    Given the player has just used the radar
    When the player presses Q again within 1.5 seconds
    Then no new pulse is emitted

  @MIN-09
  Scenario: The laser digs only while parked
    Given a lander in the air with laser charge
    When the player holds E for 1 second
    Then no crater exists
    And the laser charge has not changed

  @MIN-10
  Scenario: The laser digs a crater and spends its charge
    Given a parked lander with 6 seconds of laser charge
    When the player holds E for 2 seconds
    Then a crater 3 metres deep exists under the lander
    And the laser charge is 4 seconds
    And the lander has followed the floor down

  @MIN-11
  Scenario: Digging in the same place deepens one crater
    Given a parked lander over a crater
    When the player digs again without moving
    Then the same crater gets deeper
    And no new crater is created

  @MIN-12
  Scenario: Digging exposes and collects the mineral
    Given a parked lander directly above a buried mineral
    When the player holds E until the mineral is exposed
    Then a MineralExposed event is emitted
    And the mineral is in cargo by contact

  @MIN-13
  Scenario: Digging in the wrong place can waste the laser
    Given a parked lander far from any buried mineral with 6 seconds of laser charge
    When the player holds E for 7 seconds
    Then the laser charge is 0
    And the mineral is not exposed

  @MIN-14
  Scenario: Craters survive terrain regeneration
    Given a crater at a known point
    When the terrain patch regenerates
    Then the ground height at that point is unchanged

  @MIN-15
  Scenario: A required tool is always provided
    Given a level whose minerals include a buried one
    When a mission starts with no unlocked tools
    Then the laser is available
