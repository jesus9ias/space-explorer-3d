import { createHash } from 'node:crypto';

// A FLAC encoder for the generated audio (D-67). It writes one 16-bit channel, in blocks of
// BLOCK_SIZE samples, each as a CONSTANT, VERBATIM or FIXED subframe with Rice-coded residuals.
// It is lossless, so the loops still close without a gap (D-28).

const BLOCK_SIZE = 4096;
const BITS_PER_SAMPLE = 16;
const MIN_STREAMINFO_BLOCK = 16;
const MAX_FIXED_ORDER = 4;
const MAX_PARTITION_ORDER = 8;
const MAX_RICE_PARAMETER = 14;
const RICE_ESCAPE = 15;
const RICE_PARAMETER_BITS = 4;
const ESCAPE_WIDTH_BITS = 5;
const SUBFRAME_HEADER_BITS = 8;
const RESIDUAL_HEADER_BITS = 6;
const FRAME_SYNC = 0x3ffe;
const BLOCK_SIZE_16_BIT = 7;
const SAMPLE_RATE_16_BIT_HZ = 13;
const MONO = 0;
const SAMPLE_SIZE_16 = 4;
const SUBFRAME_CONSTANT = 0;
const SUBFRAME_VERBATIM = 1;
const SUBFRAME_FIXED = 8;
const STREAMINFO_BYTES = 34;
const CRC8_POLYNOMIAL = 0x07;
const CRC16_POLYNOMIAL = 0x8005;
const MAX_FRAME_SAMPLE_RATE = 0xffff;

const FIXED_COEFFICIENTS = [[], [1], [2, -1], [3, -3, 1], [4, -6, 4, -1]];

class BitWriter {
  private readonly bytes: number[] = [];
  private current = 0;
  private filled = 0;

  /** Writes the lowest `bits` bits of a non-negative value, up to 32. */
  write(value: number, bits: number): void {
    for (let i = bits - 1; i >= 0; i--) {
      this.current = (this.current << 1) | ((value >>> i) & 1);
      if (++this.filled === 8) this.flush();
    }
  }

  writeLong(value: number, bits: number): void {
    const high = Math.floor(value / 2 ** 32);
    this.write(high, bits - 32);
    this.write(value >>> 0, 32);
  }

  signed(value: number, bits: number): void {
    this.write(value < 0 ? value + 2 ** bits : value, bits);
  }

  zeros(count: number): void {
    for (let i = 0; i < count; i++) {
      this.current <<= 1;
      if (++this.filled === 8) this.flush();
    }
  }

  align(): void {
    if (this.filled > 0) this.zeros(8 - this.filled);
  }

  get length(): number {
    return this.bytes.length;
  }

  toBytes(from = 0): Uint8Array {
    return Uint8Array.from(this.bytes.slice(from));
  }

  private flush(): void {
    this.bytes.push(this.current & 0xff);
    this.current = 0;
    this.filled = 0;
  }
}

function crc(bytes: Uint8Array, width: 8 | 16, polynomial: number): number {
  const top = 1 << (width - 1);
  const mask = (1 << width) - 1;
  let value = 0;
  for (const byte of bytes) {
    value ^= byte << (width - 8);
    for (let bit = 0; bit < 8; bit++) {
      value = value & top ? ((value << 1) ^ polynomial) & mask : (value << 1) & mask;
    }
  }
  return value;
}

/** The frame number, coded as UTF-8 codes a character. */
function writeFrameNumber(writer: BitWriter, value: number): void {
  if (value < 0x80) {
    writer.write(value, 8);
    return;
  }
  let count = 2;
  while (value >= 2 ** (5 * count + 1)) count++;
  const lead = (0xff << (8 - count)) & 0xff;
  writer.write(lead | Math.floor(value / 2 ** (6 * (count - 1))), 8);
  for (let i = count - 2; i >= 0; i--) {
    writer.write(0x80 | (Math.floor(value / 2 ** (6 * i)) & 0x3f), 8);
  }
}

const fold = (value: number) => (value >= 0 ? value * 2 : -value * 2 - 1);

/** The bits that a signed value needs. */
const signedWidth = (min: number, max: number) => {
  let bits = 1;
  while (min < -(2 ** (bits - 1)) || max > 2 ** (bits - 1) - 1) bits++;
  return bits;
};

interface Partition {
  parameter: number;
  width: number;
}

interface ResidualPlan {
  bits: number;
  order: number;
  partitions: Partition[];
}

function residualOf(block: Int16Array, order: number): Int32Array {
  const coefficients = FIXED_COEFFICIENTS[order]!;
  const residual = new Int32Array(block.length - order);
  for (let i = order; i < block.length; i++) {
    let prediction = 0;
    for (let c = 0; c < order; c++) prediction += coefficients[c]! * block[i - 1 - c]!;
    residual[i - order] = block[i]! - prediction;
  }
  return residual;
}

/** Chooses each partition's Rice parameter, or an escape to raw samples, by estimated size. */
function planPartitions(residual: Int32Array, size: number, order: number): ResidualPlan {
  let best: ResidualPlan | null = null;
  for (let partitionOrder = 0; partitionOrder <= MAX_PARTITION_ORDER; partitionOrder++) {
    const count = 1 << partitionOrder;
    if (size % count !== 0 || size / count < order) break;
    const span = size / count;
    const partitions: Partition[] = [];
    let bits = RESIDUAL_HEADER_BITS;
    for (let p = 0; p < count; p++) {
      const start = p === 0 ? 0 : p * span - order;
      const end = (p + 1) * span - order;
      let sum = 0;
      let min = 0;
      let max = 0;
      for (let i = start; i < end; i++) {
        const value = residual[i]!;
        sum += fold(value);
        if (value < min) min = value;
        if (value > max) max = value;
      }
      const samples = end - start;
      let parameter = 0;
      let riceBits = Infinity;
      for (let k = 0; k <= MAX_RICE_PARAMETER; k++) {
        const estimate = samples * (k + 1) + Math.floor(sum / 2 ** k);
        if (estimate < riceBits) {
          riceBits = estimate;
          parameter = k;
        }
      }
      const width = signedWidth(min, max);
      const escapeBits = ESCAPE_WIDTH_BITS + samples * width;
      if (escapeBits < riceBits) {
        partitions.push({ parameter: RICE_ESCAPE, width });
        bits += RICE_PARAMETER_BITS + escapeBits;
      } else {
        partitions.push({ parameter, width });
        bits += RICE_PARAMETER_BITS + riceBits;
      }
    }
    if (best === null || bits < best.bits) best = { bits, order: partitionOrder, partitions };
  }
  return best!;
}

function writeResidual(
  writer: BitWriter,
  residual: Int32Array,
  size: number,
  order: number,
  plan: ResidualPlan,
): void {
  writer.write(0, 2);
  writer.write(plan.order, 4);
  const span = size >> plan.order;
  plan.partitions.forEach((partition, p) => {
    const start = p === 0 ? 0 : p * span - order;
    const end = (p + 1) * span - order;
    writer.write(partition.parameter, RICE_PARAMETER_BITS);
    if (partition.parameter === RICE_ESCAPE) {
      writer.write(partition.width, ESCAPE_WIDTH_BITS);
      for (let i = start; i < end; i++) writer.signed(residual[i]!, partition.width);
      return;
    }
    const k = partition.parameter;
    for (let i = start; i < end; i++) {
      const folded = fold(residual[i]!);
      writer.zeros(Math.floor(folded / 2 ** k));
      writer.write(1, 1);
      writer.write(folded % 2 ** k, k);
    }
  });
}

function writeSubframe(writer: BitWriter, block: Int16Array): void {
  if (block.every((value) => value === block[0])) {
    writer.write(SUBFRAME_CONSTANT << 1, SUBFRAME_HEADER_BITS);
    writer.signed(block[0]!, BITS_PER_SAMPLE);
    return;
  }
  let best: { bits: number; order: number; residual: Int32Array; plan: ResidualPlan } | null = null;
  for (let order = 0; order <= Math.min(MAX_FIXED_ORDER, block.length); order++) {
    const residual = residualOf(block, order);
    const plan = planPartitions(residual, block.length, order);
    const bits = order * BITS_PER_SAMPLE + plan.bits;
    if (best === null || bits < best.bits) best = { bits, order, residual, plan };
  }
  if (best === null || best.bits >= block.length * BITS_PER_SAMPLE) {
    writer.write(SUBFRAME_VERBATIM << 1, SUBFRAME_HEADER_BITS);
    for (const value of block) writer.signed(value, BITS_PER_SAMPLE);
    return;
  }
  writer.write((SUBFRAME_FIXED + best.order) << 1, SUBFRAME_HEADER_BITS);
  for (let i = 0; i < best.order; i++) writer.signed(block[i]!, BITS_PER_SAMPLE);
  writeResidual(writer, best.residual, block.length, best.order, best.plan);
}

function writeFrame(writer: BitWriter, block: Int16Array, frame: number, sampleRate: number): void {
  const start = writer.length;
  writer.write(FRAME_SYNC, 14);
  writer.write(0, 2);
  writer.write(BLOCK_SIZE_16_BIT, 4);
  writer.write(SAMPLE_RATE_16_BIT_HZ, 4);
  writer.write(MONO, 4);
  writer.write(SAMPLE_SIZE_16, 3);
  writer.write(0, 1);
  writeFrameNumber(writer, frame);
  writer.write(block.length - 1, 16);
  writer.write(sampleRate, 16);
  writer.write(crc(writer.toBytes(start), 8, CRC8_POLYNOMIAL), 8);
  writeSubframe(writer, block);
  writer.align();
  writer.write(crc(writer.toBytes(start), 16, CRC16_POLYNOMIAL), 16);
}

function pcmMd5(samples: Int16Array): Buffer {
  const bytes = Buffer.alloc(samples.length * 2);
  samples.forEach((value, i) => bytes.writeInt16LE(value, i * 2));
  return createHash('md5').update(bytes).digest();
}

/** Encodes one channel of 16-bit samples as a FLAC file. */
export function encodeFlac(samples: Int16Array, sampleRate: number): Buffer {
  if (sampleRate > MAX_FRAME_SAMPLE_RATE) throw new Error('FLAC: sample rate too high');
  const frames = new BitWriter();
  let minFrame = Infinity;
  let maxFrame = 0;
  for (let at = 0, frame = 0; at < samples.length; at += BLOCK_SIZE, frame++) {
    const before = frames.length;
    writeFrame(frames, samples.subarray(at, at + BLOCK_SIZE), frame, sampleRate);
    minFrame = Math.min(minFrame, frames.length - before);
    maxFrame = Math.max(maxFrame, frames.length - before);
  }

  const header = new BitWriter();
  header.write(0x664c6143, 32); // "fLaC"
  header.write(1, 1); // The last metadata block.
  header.write(0, 7); // STREAMINFO.
  header.write(STREAMINFO_BYTES, 24);
  const streamBlock = Math.max(MIN_STREAMINFO_BLOCK, Math.min(BLOCK_SIZE, samples.length));
  header.write(streamBlock, 16);
  header.write(streamBlock, 16);
  header.write(minFrame === Infinity ? 0 : minFrame, 24);
  header.write(maxFrame, 24);
  header.write(sampleRate, 20);
  header.write(0, 3); // One channel.
  header.write(BITS_PER_SAMPLE - 1, 5);
  header.writeLong(samples.length, 36);
  for (const byte of pcmMd5(samples)) header.write(byte, 8);
  return Buffer.concat([header.toBytes(), frames.toBytes()]);
}

const WAV_PCM = 1;

/** Reads a 16-bit mono PCM WAV file, as `toWav` writes them. */
export function readWav(bytes: Buffer): { sampleRate: number; samples: Int16Array } {
  if (
    bytes.length < 12 ||
    bytes.toString('latin1', 0, 4) !== 'RIFF' ||
    bytes.toString('latin1', 8, 12) !== 'WAVE'
  ) {
    throw new Error('WAV: not a RIFF WAVE file');
  }
  let sampleRate = 0;
  for (let at = 12; at + 8 <= bytes.length;) {
    const id = bytes.toString('latin1', at, at + 4);
    const size = bytes.readUInt32LE(at + 4);
    const body = at + 8;
    if (id === 'fmt ') {
      const format = bytes.readUInt16LE(body);
      const channels = bytes.readUInt16LE(body + 2);
      const bits = bytes.readUInt16LE(body + 14);
      if (format !== WAV_PCM || channels !== 1 || bits !== BITS_PER_SAMPLE) {
        throw new Error('WAV: not 16-bit mono PCM');
      }
      sampleRate = bytes.readUInt32LE(body + 4);
    } else if (id === 'data') {
      if (sampleRate === 0) throw new Error('WAV: data before format');
      const samples = new Int16Array(Math.floor(size / 2));
      for (let i = 0; i < samples.length; i++) samples[i] = bytes.readInt16LE(body + i * 2);
      return { sampleRate, samples };
    }
    at = body + size + (size % 2);
  }
  throw new Error('WAV: no data');
}
