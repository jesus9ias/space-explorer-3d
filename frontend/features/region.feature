Feature: Region II

  @sim @REG-01
  Scenario: Level 13 unlocks with the first completion of level 12
    Given a save where level 12 has never been completed
    When level 12 is completed
    Then level 13 is unlocked
    And level 14 is locked

  @ui @REG-02
  Scenario: The selector has no tabs before Region II
    Given a save where level 12 has never been completed
    When the level selector shows
    Then there are no region tabs
    And there are 12 level cards

  @ui @REG-03
  Scenario: The selector opens on the current region
    Given a save where levels 1 to 14 are completed
    When the level selector shows
    Then the Region II tab is selected
    And there are 12 level cards
    And the level 15 card is current

  @ui @REG-04
  Scenario: Each region has its own summary
    Given a save where levels 1 to 14 are completed
    When the player selects the Region I tab
    Then the summary reads 12 of 12 planets completed

  @sim @REG-05
  Scenario Outline: Loadout slots depend on the region
    Given storage holds 6 modules, all equipped in order
    When a mission starts on level <level>
    Then the first <slots> modules apply

    Examples:
      | level | slots |
      | 3     | 3     |
      | 13    | 5     |

  @ui @REG-06
  Scenario: A Region II briefing has 5 slots
    Given Region II is open and storage holds 6 modules
    When the player opens the briefing of level 13
    Then those modules can be equipped in 5 slots
    And a sixth cannot be added

  @sim @REG-07
  Scenario: Completing level 24 without the key does not complete the game
    Given a mission on level 24 that escapes without the wormhole key
    When the mission reaches COMPLETE
    Then level 24 is completed with its stars
    And the game is not complete

  @ui @REG-08
  Scenario: The selector says whether the Warlord still stands
    Given a save where level 24 is completed and the key is not in storage
    When the Region II tab shows
    Then the summary says that the Warlord still stands
    And the level 24 card shows the Warlord marker

  @sim @REG-09
  Scenario: A save from before Region II loads
    Given a save with no frontier section and 3 modules in the loadout
    When it is loaded
    Then it has no relics, no key and no aliens destroyed, with no warning
    And the loadout is unchanged
