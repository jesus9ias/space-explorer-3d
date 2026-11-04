Feature: Cargo and storage

  @sim @STO-01
  Scenario: Cargo is committed on completion
    Given a mission with a mineral and an optional item in cargo
    When the mission reaches COMPLETE
    Then storage contains the mineral and the module

  @sim @STO-02
  Scenario Outline: Cargo is lost without completion
    Given a mission with an optional item in cargo
    When the mission ends by <ending>
    Then storage does not contain the module
    And the item is available again on the next run

    Examples:
      | ending        |
      | an explosion  |
      | being stranded|
      | early escape  |
      | restart       |
      | exit to menu  |

  @ui @STO-03
  Scenario: Reloading during a mission commits nothing
    Given a mission with an optional item in cargo
    When the page is reloaded
    Then storage does not contain the module

  @sim @STO-04
  Scenario: A replay also commits
    Given level 1 has already been completed and its item was not collected
    When the player replays level 1, collects the item and completes the mission
    Then storage contains the module

  @sim @STO-05
  Scenario: A collected item does not appear again
    Given the module of a level is already in storage
    When a new mission starts on that level
    Then the item is not in the level

  @sim @STO-06
  Scenario: Required minerals appear on replays and add up
    Given storage holds 2 verdanite
    When level 1 with 2 verdanite minerals is completed
    Then storage holds 4 verdanite

  @sim @STO-07
  Scenario: An item may require a tool
    Given a level with a buried item that requires the laser, and a save without the laser
    When a mission starts
    Then the item exists but cannot be exposed

  @sim @STO-08
  Scenario: The tool opens the old item
    Given a save with the laser unlocked
    When a mission starts on that level and the player digs at the item's site
    Then the item is exposed and can be collected

  @sim @STO-09
  Scenario Outline: Modules change the mission
    Given a level with 60 fuel
    When a mission starts with the module <module>
    Then <effect>

    Examples:
      | module       | effect                                 |
      | fuel_tank_1  | the mission starts with 75 fuel        |
      | hull_plating | the mission starts with 4 HP           |
      | gyro         | wind force is half of the level's      |
      | shocks       | the safe impact is 14 m/s              |
      | radar_array  | the radar radius is 90 metres          |
      | prospector   | all minerals are detected from the start |

  @sim @STO-10
  Scenario: Modules do not change the level's base data
    Given a mission started with the module fuel_tank_1
    Then the level config still has 60 fuel

  @ui @STO-11
  Scenario: Storage shows found and unknown things
    Given storage holds verdanite and the module fuel_tank_1
    When the player opens Storage
    Then verdanite shows with its count
    And fuel_tank_1 shows with its effect and origin planet
    And things not found show as silhouettes

  @sim @STO-13
  Scenario: Radar shows items but the compass does not
    Given an uncollected item 30 metres from the lander
    When the player presses Q
    Then a beacon shows on the item
    And the compass does not point at the item

  @sim @STO-14
  Scenario: A module with no usable tool has no effect
    Given a level without turbines and a save without turbines
    When a mission starts with battery_1 equipped
    Then the mission has no battery

  @ui @STO-12
  Scenario: The HUD marks cargo as unconfirmed
    Given a mission in progress
    When the lander collects an optional item
    Then the HUD shows the item in cargo as unconfirmed
