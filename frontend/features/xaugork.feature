Feature: The Xaugork

  @sim @XAU-01
  Scenario: A fighter charges and fires a bolt
    Given an orbit with one fighter holding ahead of the lander
    When the fighter's cooldown ends
    Then it charges for 1 second
    And fires a bolt at the lander's position at the start of the charge

  @sim @XAU-02
  Scenario: A bolt counts as an orbit collision
    Given a bolt about to touch the lander
    When it touches
    Then the lander loses 1 HP, is knocked back and becomes invulnerable

  @sim @XAU-03
  Scenario: A shield absorbs a bolt
    Given a mission with shield_1 and a bolt about to touch the lander
    When it touches
    Then a shield charge is spent and the HP are unchanged

  @sim @XAU-04
  Scenario: Interceptors fire during the descent
    Given an interceptor at 400 metres with the descending lander within its sight
    When its cooldown ends
    Then it charges and fires at the lander

  @ui @XAU-05
  Scenario: The Xaugork interrupt the first launch on level 13
    Given level 13 has never been launched
    When the player launches level 13 and the launch ends
    Then the transmission of the Xaugork Empire shows with no Skip
    And then the transmission of Central Command
    And the mission clock does not run until it ends

  @ui @XAU-06
  Scenario: The transmission can be skipped once seen
    Given the transmission of level 13 has been seen
    When the player launches level 13 and the launch ends
    Then the transmission shows with Skip
    And Esc ends it and orbit starts

  @ui @XAU-07
  Scenario: A restart does not repeat the transmission
    Given a mission on level 13 after its transmission
    When the player restarts from pause
    Then orbit starts with no transmission
