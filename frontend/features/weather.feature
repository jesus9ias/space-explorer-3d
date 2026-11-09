Feature: Weather

  @sim @WEA-01
  Scenario: Weather does not depend on the orbit seed
    Given level 15 played twice with the same inputs on the planet and different orbit seeds
    Then the lightning strikes fall at the same times and places

  @sim @WEA-02
  Scenario: Lightning warns before it strikes
    Given a lightning strike chosen at the lander's position
    Then a warning lasts 1.5 seconds before the bolt falls

  @sim @WEA-03
  Scenario: A strike damages the engines
    Given a parked lander within 8 metres of a strike point
    When the bolt falls
    Then the engine fault lasts 6 seconds
    And thrust is halved and sideways thrust does nothing

  @sim @WEA-04
  Scenario: A second strike during a fault removes HP
    Given a lander with an engine fault
    When another bolt falls within 8 metres
    Then the lander loses 1 HP
    And the fault starts again

  @sim @WEA-05
  Scenario: The water protects from lightning
    Given a lander under water within 8 metres of a strike point
    When the bolt falls
    Then there is no engine fault

  @sim @WEA-06
  Scenario: A gust adds to the wind
    Given a level with gusts of strength 6
    When a gust is at its peak
    Then the wind is 6 stronger along its direction

  @sim @WEA-07
  Scenario: An ion storm weakens the radar
    Given a level with an ion storm
    When the player pulses the radar out of range of a buried mineral 137 metres away
    Then the radar radius is 30 metres
    And the distance reads 150 metres

  @sim @WEA-08
  Scenario: The night side has no solar charge
    Given a night level and a lander out of water with a half battery
    When 10 seconds pass
    Then the battery is unchanged

  @sim @WEA-09
  Scenario: A meteor makes a crater and hurts
    Given a parked lander 4 metres from a meteor's point
    When it lands
    Then the lander loses 1 HP
    And a crater 2 metres deep is at the point
