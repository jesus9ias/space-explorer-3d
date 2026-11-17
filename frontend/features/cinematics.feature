@ui
Feature: Cinematics

  @CIN-01
  Scenario: The story draws its shots in 3D
    Given a new save and the cinematics on
    When the player presses Begin
    Then the 3D shot "intro-city" is drawn behind the story

  @CIN-02
  Scenario: Reduced motion keeps the drawn scenes
    Given the system prefers reduced motion
    And a new save and the cinematics on
    When the player presses Begin
    Then no 3D shot is drawn
    And the active scene is "city"

  @CIN-03
  Scenario: The congratulations screen leads into the credits
    Given level 12 has never been completed
    When level 12 is completed
    Then a congratulations screen is shown
    When the player presses Back to missions
    Then the credits roll
    And the ending cannot be skipped yet

  @CIN-04
  Scenario: The ending plays to the selector
    Given the ending is replayed
    When the false ending and the credits pass
    Then each line of the transmission shows in order
    And the overlay dissolves after the last shot
    And the level selector shows

  @CIN-05
  Scenario: The ending can be skipped
    Given the ending is replayed
    When the player presses Skip
    Then the level selector shows

  @CIN-06
  Scenario: The ending changes its music for the surprise
    Given the ending is replayed
    Then the music track is "farewell"
    When the false ending and the credits pass
    And the first line of the transmission passes
    Then the music track is "outro"
    When the player presses Skip
    Then the music track is "menu"

  @CIN-07
  Scenario Outline: Replay ending needs the last level
    Given a save where level 12 <state>
    Then the Replay ending control is <shown>

    Examples:
      | state             | shown     |
      | was completed     | shown     |
      | was not completed | not shown |

  @CIN-08
  Scenario: The transmission follows the language
    Given the language is Spanish and the ending is replayed
    When the false ending and the credits pass
    Then the transmission line 1 is in Spanish

  @CIN-09
  Scenario: The credits roll between the false ending and the transmission
    Given the ending is replayed
    When the false ending passes
    Then the credits roll
    And no line of the transmission shows
    When the credits pass
    Then the transmission line 1 shows

  @CIN-10
  Scenario: The first key leads into the final ending
    Given the wormhole key has never been committed
    When level 24 is completed with the wormhole key
    And the player presses Back to missions
    Then the final ending plays
    And the final ending can be skipped

  @CIN-11
  Scenario: A later key leads to the selector
    Given the wormhole key is in storage
    When level 24 is completed with the wormhole key
    And the player presses Back to missions
    Then the level selector shows

  @CIN-12
  Scenario: The final ending plays to the selector
    Given the final ending is replayed
    When the victory and the way home pass
    Then the credits roll
    When the final credits pass
    Then each line of the coda shows in order
    And the title card shows
    And the overlay dissolves after the title card
    And the level selector shows

  @CIN-13
  Scenario: The final ending ends on the music of the intro
    Given the final ending is replayed
    Then the music track is "homecoming"
    When the victory, the way home and the credits pass
    Then the music of the intro plays
    When the player presses Skip
    Then the music track is "menu"

  @CIN-14
  Scenario Outline: Replay final ending needs the key
    Given a save where the wormhole key <state>
    Then the Replay final ending control is <shown>

    Examples:
      | state             | shown     |
      | is in storage     | shown     |
      | is not in storage | not shown |

  @CIN-15
  Scenario: The final ending follows the language
    Given the language is Spanish and the final ending is replayed
    Then the final line 1 is in Spanish
