Feature: Combat on the planet

  @sim @CMB-01
  Scenario: An alien charges before it fires
    Given a sentinel with line of sight to a parked lander 40 metres away
    When its cooldown ends
    Then it locks the lander's position and charges for 1.2 seconds
    And only then fires

  @sim @CMB-02
  Scenario: A shot hits the lander where it was locked
    Given a sentinel charging at a parked lander
    When the charge ends with the lander still there
    Then the lander loses 1 HP and becomes invulnerable

  @sim @CMB-03
  Scenario: Hopping dodges a shot
    Given a sentinel charging at a parked lander
    When the lander hops at once
    Then the shot misses

  @sim @CMB-04
  Scenario: Terrain blocks the line of sight
    Given a sentinel behind a ridge from the lander
    Then it does not charge

  @sim @CMB-05
  Scenario: Water hides the lander
    Given a sentinel within sight of a lander under water
    Then it does not charge

  @sim @CMB-06
  Scenario: The lander's laser locks the nearest alien
    Given two sentinels at 30 and 40 metres with line of sight
    When the player holds fire
    Then the sentinel at 30 metres is the target
    And it loses 2 HP per second while laser charge drains 1 second per second

  @sim @CMB-07
  Scenario: Firing with no target spends nothing
    Given no alien within 45 metres
    When the player holds fire for 2 seconds
    Then laser charge is unchanged

  @sim @CMB-08
  Scenario: The laser does not fire under water
    Given a lander under water with a sentinel 20 metres away
    When the player holds fire
    Then the sentinel loses no HP

  @sim @CMB-09
  Scenario: Destroying a carrier drops its mineral
    Given a carrier holding a required mineral
    When it is destroyed
    Then the mineral lies on the ground below it
    And it can be collected by contact

  @sim @CMB-10
  Scenario: The compass shows a carried mineral at its carrier
    Given a carrier holding the only required mineral left
    Then the compass points at the carrier
    And says it is held by a carrier

  @sim @CMB-11
  Scenario: A drone circles its site
    Given a drone guarding a site
    When 2 seconds pass
    Then it has moved along a circle of 20 metres around the site, 12 metres above the ground

  @sim @CMB-12
  Scenario: Aliens are there again on the next run
    Given a mission where every alien was destroyed and the mission was completed
    When a new mission starts on that level
    Then every alien is alive

  @sim @CMB-13
  Scenario: Digging takes priority over firing
    Given a parked lander over a buried mineral with a sentinel in range
    When the player holds dig and fire
    Then it digs
    And the sentinel loses no HP

  @sim @CMB-14
  Scenario: Region I has no aliens
    Given a mission on level 3
    When the player holds fire
    Then laser charge is unchanged
