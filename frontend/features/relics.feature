Feature: Relics

  @sim @REL-01
  Scenario: A relic's alien is optional
    Given a mission on level 15 that destroys no optional alien
    When the player collects every required mineral and escapes
    Then the mission is complete
    And no relic is committed

  @sim @REL-02
  Scenario: A relic drops and is committed on completion
    Given a mission on level 15
    When the shard's alien is destroyed, the shard is collected and the mission completes
    Then storage holds the shard of level 15

  @sim @REL-03
  Scenario: A relic is lost without completion
    Given a mission on level 15 with the shard in cargo
    When the mission ends in FAILED
    Then storage does not hold the shard of level 15

  @sim @REL-04
  Scenario: An owned relic does not drop again
    Given the shard of level 15 is already in storage
    When its alien is destroyed on a new run
    Then it drops nothing

  @ui @REL-05
  Scenario: The briefing of level 24 names the missing relics
    Given storage holds 2 shards and no lens
    When the player opens the briefing of level 24
    Then it says that the Warlord cannot be defeated
    And it lists 1 missing shard and the missing lens

  @sim @REL-06
  Scenario: Power cells add laser charge on level 24 only
    Given storage holds 3 power cells
    Then a mission on level 24 has 12 more seconds of laser than the level's own
    And a mission on level 23 has the level's own laser
