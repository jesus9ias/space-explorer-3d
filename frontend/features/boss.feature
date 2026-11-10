Feature: The Warlord

  @sim @BOS-01
  Scenario: The Warlord arrives with the last required mineral
    Given a mission on level 24 with one required mineral left
    When it is collected
    Then the Warlord arrives
    And the mission is in ESCAPE

  @sim @BOS-02
  Scenario: The shield stops everything without the disruptor
    Given storage holds 2 shards and the lens
    When the player presses the radar within 70 metres of the Warlord
    Then the shield stays up
    And the HUD says 2 of 3 shards

  @sim @BOS-03
  Scenario: The disruptor lowers the shield
    Given storage holds 3 shards
    When the player presses the radar within 70 metres of the Warlord
    Then the shield is down for 8 seconds

  @sim @BOS-04
  Scenario: Without the lens the beam scatters
    Given storage holds 3 shards and no lens, and the shield is down
    When the player fires at the Warlord
    Then it loses no HP
    And the HUD says the beam scatters

  @sim @BOS-05
  Scenario: With the lens the laser harms it
    Given storage holds 3 shards and the lens, and the shield is down
    When the player fires at the Warlord for 1 second
    Then it loses 2 HP

  @sim @BOS-06
  Scenario: The Warlord drops the key
    Given the Warlord with 1 HP left and its shield down
    When it is destroyed
    Then the wormhole key lies on the ground below it

  @sim @BOS-07
  Scenario: Escaping with the key completes the game
    Given a mission on level 24 with the key in cargo
    When the mission reaches COMPLETE
    Then storage holds the wormhole key
    And the game is complete

  @sim @BOS-08
  Scenario: The Warlord never blocks the escape
    Given the Warlord has arrived
    When the lander climbs to the escape altitude
    Then the mission reaches COMPLETE

  @sim @BOS-09
  Scenario: Losing the mission loses the key
    Given a mission on level 24 with the key in cargo
    When the lander explodes
    Then storage does not hold the wormhole key

  @sim @BOS-10
  Scenario: The Warlord fires volleys
    Given the Warlord with its cooldown over and the lander moving sideways
    When it fires
    Then it locks 3 points: the lander, and 5 metres ahead of and behind it

  @sim @BOS-11
  Scenario: The Warlord appears only on its level
    Given a mission on level 23
    When the last required mineral is collected
    Then no Warlord arrives
