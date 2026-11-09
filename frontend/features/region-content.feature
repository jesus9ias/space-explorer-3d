@sim
Feature: Content of Region II

  @CON-09
  Scenario: Region II has its relics
    Then each level from 13 to 23 has exactly one relic, dropped by a sentinel or a drone
    And there are 3 shards, 1 lens and 7 power cells

  @CON-10
  Scenario: Every carried mineral has a carrier
    Then every carried mineral is held by exactly one carrier of its level
    And every guard is within 15 metres of the site it guards

  @CON-11
  Scenario: Only level 24 has a boss
    Then level 24 has the Warlord and no other level has a boss

  @CON-12
  Scenario: The reference pilot meets the balance rules of Region II
    Then it meets every rule in section 18.10
