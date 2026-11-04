Feature: Saves and settings

  @sim @SAV-01
  Scenario: A corrupt save does not crash
    Given a save that is not valid JSON
    When it is loaded
    Then a new save is used
    And a warning is reported

  @sim @SAV-02
  Scenario: Partial corruption keeps what is valid
    Given a save with valid levels and an invalid storage section
    When it is loaded
    Then the levels are kept
    And storage is reset
    And a warning is reported

  @sim @SAV-03
  Scenario: Old versions migrate
    Given a save of a previous version
    When it is loaded
    Then it is migrated to the current version with its progress

  @sim @SAV-04
  Scenario: Tampered values are rejected
    Given a save listing a module that does not exist and a negative best score
    When it is loaded
    Then those values are discarded

  @sim @SAV-05
  Scenario: The commit is atomic
    Given a mission reaching COMPLETE
    When the commit is written
    Then storage, score, stars, unlocks and achievements are all written in a single save

  @ui @SAV-06
  Scenario: Storage unavailable
    Given localStorage is not available
    When the game loads
    Then it can be played
    And a notice says progress will not be saved

  @ui @SAV-07
  Scenario: Reset progress asks first
    When the player chooses Reset Progress in Settings
    Then a confirmation is required before anything is erased

  @ui @SET-01
  Scenario: Language change
    Given the language is English
    When the player switches to Spanish
    Then all visible text changes without a reload
    And the choice is remembered

  @sim @SET-02
  Scenario: Translation files match
    Then en.json and es.json have the same keys and no empty values

  @ui @SET-03
  Scenario: Theme change
    When the player switches the theme
    Then the menus change theme
    And the choice is remembered

  @ui @SET-04
  Scenario: No WebGL
    Given a browser without WebGL2
    When the game loads
    Then a clear message is shown instead of a blank page

  @ui @SET-05
  Scenario: Debug parameters are ignored in production
    Given a production build
    When the page opens with ?god or ?phase=surface
    Then the game behaves normally
    And window.dbg is not defined
