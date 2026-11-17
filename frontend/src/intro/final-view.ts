/** What the overlay of the final ending shows. The app moves it along (spec 8.2). */
export interface FinalView {
  phase: 'story' | 'credits' | 'coda' | 'card';
  /** Which step of the story or of the coda. */
  step: number;
  exiting: boolean;
}
