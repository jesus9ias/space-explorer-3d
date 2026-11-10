import { useEffect, useState } from 'react';
import { TRANSMISSION_LINE_MS, type TransmissionLine } from '../../content/transmissions';
import { TransmissionOverlay } from '../../intro/TransmissionOverlay';
import type { AudioDirector } from '../audio/audio-director';
import { prefersReducedMotion } from './cinematic';

const TYPING_TICK_MS = 40;
/** Long enough to show any line whole, when reduced motion leaves out the typing. */
const WHOLE_LINE_MS = 1e9;

interface TransmissionContainerProps {
  lines: readonly TransmissionLine[];
  skippable: boolean;
  audio?: AudioDirector | undefined;
  onEnd(): void;
}

/** Moves a transmission along, line by line, with its cues (spec 18.5). */
export function TransmissionContainer({
  lines,
  skippable,
  audio,
  onEnd,
}: TransmissionContainerProps) {
  const [index, setIndex] = useState(0);
  const [typing, setTyping] = useState({ index: 0, ms: 0 });
  const [reducedMotion] = useState(prefersReducedMotion);
  const line = lines[index];
  const last = index >= lines.length - 1;

  const next = () => {
    if (last) onEnd();
    else setIndex(index + 1);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (index >= lines.length - 1) onEnd();
      else setIndex(index + 1);
    }, TRANSMISSION_LINE_MS);
    return () => clearTimeout(timer);
  }, [index, lines.length, onEnd]);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const begin = Date.now();
    const ticker = setInterval(() => setTyping({ index, ms: Date.now() - begin }), TYPING_TICK_MS);
    return () => clearInterval(ticker);
  }, [index, reducedMotion]);

  // Each sender opens its own channel: the Empire's is hostile.
  const sender = line?.sender;
  useEffect(() => {
    if (!sender) return;
    audio?.playCue({ id: sender === 'xaugork' ? 'hostile_transmission' : 'transmission', rate: 1 });
  }, [audio, sender, index]);

  if (!line) return null;
  const elapsedMs = reducedMotion ? WHOLE_LINE_MS : typing.index === index ? typing.ms : 0;
  return (
    <TransmissionOverlay
      line={line}
      elapsedMs={elapsedMs}
      skippable={skippable}
      onContinue={next}
      onSkip={onEnd}
    />
  );
}
