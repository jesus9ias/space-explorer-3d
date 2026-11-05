/** What the intro overlay shows. The controller in app/intro-state computes it. */
export interface IntroView {
  started: boolean;
  /** 0-based. */
  paragraph: number;
  exiting: boolean;
  muted: boolean;
}
