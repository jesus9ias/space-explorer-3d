/** Who speaks a line of a transmission. The Xaugork Empire's lines have a hostile style. */
export type TransmissionSender = 'xaugork' | 'command';

export interface TransmissionLine {
  sender: TransmissionSender;
  /** The i18n key of the line. */
  key: string;
}

/** How long a line stays, if the player does not continue first (spec 18.5). */
export const TRANSMISSION_LINE_MS = 12_000;

/** The i18n key of each sender's heading. */
export const SENDER_KEYS: Readonly<Record<TransmissionSender, string>> = {
  xaugork: 'transmission.sender.xaugork',
  command: 'transmission.sender.command',
};

/** The transmissions that interrupt a launch, by level id (spec 18.5). */
export const TRANSMISSIONS: Readonly<Record<number, readonly TransmissionLine[]>> = {
  13: [
    { sender: 'xaugork', key: 'transmission.umbra.threat' },
    { sender: 'command', key: 'transmission.umbra.command' },
  ],
};

export function transmissionFor(levelId: number): readonly TransmissionLine[] | undefined {
  return TRANSMISSIONS[levelId];
}
