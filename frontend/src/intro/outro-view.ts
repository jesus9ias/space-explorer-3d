/** What the overlay of the ending shows. The app moves it along (spec 8.1). */
export interface OutroView {
  phase: 'approach' | 'pause' | 'message' | 'entry';
  /** Which line of the transmission, while in `message`. */
  line: number;
  exiting: boolean;
}
