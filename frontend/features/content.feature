@sim
Feature: Content integrity

  @CON-01
  Scenario: Every level is valid
    Then all 12 levels pass the level schema
    And each has text in both languages

  @CON-02
  Scenario: Every site meets its terrain rule
    Then every mineral and item site in every level meets its rule from section 6.1
    And all sites are at least 35 metres apart

  @CON-03
  Scenario: Every level provides what its minerals need
    Then each level with an underwater mineral provides turbines
    And each level with a buried mineral provides the laser
    And laser charge is at least twice the digging time of its buried minerals

  @CON-04
  Scenario: Every module exists and can be found
    Then every item references an existing module
    And every module appears in exactly one level

  @CON-05
  Scenario: Every item is reachable once the campaign is complete
    Then no item in the campaign is unreachable once all 12 levels are complete

  @CON-06
  Scenario: Text never mentions the rover or Roger
    Then no text in en.json or es.json mentions "rover" or "Roger"

  @CON-08
  Scenario: Every mineral kind is unique
    Then there are 12 mineral kinds, one for each planet
    And no two kinds share a shape or a color
    And every kind has a name and lore in both languages

  @CON-07
  Scenario: The reference pilot meets the balance rules
    Then it meets every rule in section 6.4
