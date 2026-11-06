@sim
Feature: Module signals

  @SIG-01
  Scenario: A far module gives a weak signal with no position
    Given an uncollected item 150 metres from the lander
    When the player presses Q
    Then the module signal reads "weak"
    And the module signal gives no distance
    And the item is not located

  @SIG-02
  Scenario: A nearer module gives a strong signal with no position
    Given an uncollected item 70 metres from the lander
    When the player presses Q
    Then the module signal reads "strong"
    And the module signal gives no distance
    And the item is not located

  @SIG-03
  Scenario: A module in range is located for the whole mission
    Given an uncollected item 30 metres from the lander
    When the player presses Q
    And 10 seconds pass with no input
    Then the item is located 30 metres away
    And no beacon shows on the item

  @SIG-04
  Scenario: The Radar Array shows the direction of a far module
    Given an uncollected item 150 metres from a lander with the Radar Array
    When the player presses Q
    Then the module signal reads "weak"
    And the module signal gives its direction
    And the module signal gives no distance

  @SIG-05
  Scenario: A planet with no modules says so
    Given a mission on a level with no items
    Then the signal status is "none"

  @SIG-06
  Scenario: A planet whose module is in storage says so
    Given a mission on a level whose only item is already in storage
    Then the signal status is "recovered"

  @SIG-07
  Scenario: A module is announced before any pulse
    Given an uncollected item 150 metres from the lander
    Then the signal status is "unknown"
    And the module signal has no reading yet

  @SIG-08
  Scenario: A module in cargo is no longer a signal
    Given an uncollected item 2 metres from the lander
    When one step passes
    Then the signal status is "clear"

  @SIG-09
  Scenario: The radar message does not contradict a located module
    Given an uncollected item 30 metres from the lander
    When the player presses Q
    Then the radar message is "radarSignalLocated"

  @SIG-10
  Scenario: A located module wins the message over a far mineral
    Given an uncollected item 30 metres from the lander and a buried mineral 92 metres from it
    When the player presses Q
    Then the radar message is "radarSignalLocated"
    And the HUD still shows a buried mineral about 90 metres away

  @SIG-11
  Scenario: The HUD asks to dig on a located buried module
    Given a parked lander directly above a buried item it has the tool for
    When the player presses Q
    And 4 seconds pass with no input
    Then the prompt is "dig"

  @SIG-12
  Scenario: The HUD says when a tool is missing
    Given a parked lander directly above a buried item it has no tool for
    When the player presses Q
    And 4 seconds pass with no input
    Then the prompt is "signalNeedsTool"
    And the located item is marked as needing a tool

  @SIG-13
  Scenario: Collecting the last mineral recalls a module left behind
    Given a mineral 2 metres from the lander and an item 150 metres from it
    When one step passes
    Then the radar message is "escapeSignalLeft"

  @SIG-14
  Scenario: The radar is suggested when only a module is left to find
    Given an uncollected item 150 metres from the lander on a level with no buried minerals
    Then the prompt is "hopSignal"
