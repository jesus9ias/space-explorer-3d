/** What the overlay of the ending shows. The app moves it along (spec 8.1). */
export interface OutroView {
  phase: 'montage' | 'credits' | 'pause' | 'message' | 'entry';
  /** Which shot of the montage, or which line of the transmission. */
  line: number;
  exiting: boolean;
}
