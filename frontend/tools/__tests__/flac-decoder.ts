// A FLAC decoder for the tests, independent of the encoder. It reads the subset that the encoder
// writes (one 16-bit channel, CONSTANT, VERBATIM and FIXED subframes, Rice residuals) and checks
// every CRC, so a frame that a browser would reject fails here first.

export interface DecodedFlac {
  sampleRate: number;
  totalSamples: number;
  md5: Buffer;
  samples: Int16Array;
}

const FIXED_COEFFICIENTS = [[], [1], [2, -1], [3, -3, 1], [4, -6, 4, -1]];

class BitReader {
  position = 0;

  constructor(private readonly bytes: Uint8Array) {}

  read(bits: number): number {
    let value = 0;
    for (let i = 0; i < bits; i++) {
      const byte = this.bytes[this.position >> 3];
      if (byte === undefined) throw new Error('FLAC: read past the end');
      value = value * 2 + ((byte >> (7 - (this.position & 7))) & 1);
      this.position++;
    }
    return value;
  }

  signed(bits: number): number {
    if (bits === 0) return 0;
    const value = this.read(bits);
    return value >= 2 ** (bits - 1) ? value - 2 ** bits : value;
  }

  unary(): number {
    let zeros = 0;
    while (this.read(1) === 0) zeros++;
    return zeros;
  }

  align(): void {
    this.position = Math.ceil(this.position / 8) * 8;
  }

  get byte(): number {
    return this.position >> 3;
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

export const crc8 = (bytes: Uint8Array) => crc(bytes, 8, 0x07);
export const crc16 = (bytes: Uint8Array) => crc(bytes, 16, 0x8005);

function blockSize(code: number, reader: BitReader): number {
  if (code === 1) return 192;
  if (code >= 2 && code <= 5) return 576 << (code - 2);
  if (code === 6) return reader.read(8) + 1;
  if (code === 7) return reader.read(16) + 1;
  if (code >= 8) return 256 << (code - 8);
  throw new Error('FLAC: reserved block size');
}

function frameRate(code: number, reader: BitReader, streamRate: number): number {
  if (code === 0) return streamRate;
  if (code === 12) return reader.read(8) * 1000;
  if (code === 13) return reader.read(16);
  if (code === 14) return reader.read(16) * 10;
  const table = [0, 88200, 176400, 192000, 8000, 16000, 22050, 24000, 32000, 44100, 48000, 96000];
  const rate = table[code];
  if (rate === undefined) throw new Error('FLAC: invalid sample rate');
  return rate;
}

function readResidual(reader: BitReader, size: number, order: number): number[] {
  const method = reader.read(2);
  if (method > 1) throw new Error('FLAC: reserved residual method');
  const paramBits = method === 0 ? 4 : 5;
  const escape = (1 << paramBits) - 1;
  const partitionOrder = reader.read(4);
  if (size % (1 << partitionOrder) !== 0) throw new Error('FLAC: partitions do not divide block');
  const residual: number[] = [];
  for (let p = 0; p < 1 << partitionOrder; p++) {
    const count = (size >> partitionOrder) - (p === 0 ? order : 0);
    if (count < 0) throw new Error('FLAC: partition smaller than the predictor order');
    const param = reader.read(paramBits);
    if (param === escape) {
      const bits = reader.read(5);
      for (let i = 0; i < count; i++) residual.push(reader.signed(bits));
    } else {
      for (let i = 0; i < count; i++) {
        const folded = reader.unary() * 2 ** param + reader.read(param);
        residual.push(folded % 2 === 0 ? folded / 2 : -(folded + 1) / 2);
      }
    }
  }
  return residual;
}

function readSubframe(reader: BitReader, size: number, bits: number): number[] {
  if (reader.read(1) !== 0) throw new Error('FLAC: subframe padding bit set');
  const type = reader.read(6);
  if (reader.read(1) !== 0) throw new Error('FLAC: wasted bits are not written');
  if (type === 0) return new Array<number>(size).fill(reader.signed(bits));
  if (type === 1) return Array.from({ length: size }, () => reader.signed(bits));
  if (type >= 8 && type <= 12) {
    const order = type - 8;
    const samples = Array.from({ length: order }, () => reader.signed(bits));
    const residual = readResidual(reader, size, order);
    const coefficients = FIXED_COEFFICIENTS[order]!;
    for (const value of residual) {
      let prediction = 0;
      coefficients.forEach((c, i) => (prediction += c * samples[samples.length - 1 - i]!));
      samples.push(prediction + value);
    }
    return samples;
  }
  throw new Error(`FLAC: subframe type ${type} is not in the subset`);
}

export function decodeFlac(input: Uint8Array): DecodedFlac {
  const bytes = new Uint8Array(input);
  if (Buffer.from(bytes.subarray(0, 4)).toString('latin1') !== 'fLaC') {
    throw new Error('FLAC: no marker');
  }
  const reader = new BitReader(bytes);
  reader.position = 32;
  let sampleRate = 0;
  let totalSamples = 0;
  let bitsPerSample = 0;
  let md5 = Buffer.alloc(16);
  let seenInfo = false;
  for (let last = 0; last === 0;) {
    last = reader.read(1);
    const type = reader.read(7);
    const length = reader.read(24);
    const end = reader.position + length * 8;
    if (type === 0) {
      seenInfo = true;
      reader.read(16 + 16 + 24 + 24);
      sampleRate = reader.read(20);
      if (reader.read(3) + 1 !== 1) throw new Error('FLAC: more than one channel');
      bitsPerSample = reader.read(5) + 1;
      totalSamples = reader.read(36);
      md5 = Buffer.from(bytes.subarray(reader.byte, reader.byte + 16));
    }
    reader.position = end;
  }
  if (!seenInfo) throw new Error('FLAC: no STREAMINFO');

  const samples: number[] = [];
  while (samples.length < totalSamples) {
    const start = reader.byte;
    if (reader.read(14) !== 0x3ffe) throw new Error('FLAC: lost frame sync');
    reader.read(2);
    const sizeCode = reader.read(4);
    const rateCode = reader.read(4);
    if (reader.read(4) !== 0) throw new Error('FLAC: channel assignment is not mono');
    const sizeBits = reader.read(3);
    if (sizeBits !== 4 && sizeBits !== 0) throw new Error('FLAC: sample size is not 16 bits');
    reader.read(1);
    const first = reader.read(8);
    let extra = 0;
    for (let mask = 0x80; first & mask && mask > 1; mask >>= 1) extra++;
    for (let i = 1; i < extra; i++) reader.read(8);
    const size = blockSize(sizeCode, reader);
    if (frameRate(rateCode, reader, sampleRate) !== sampleRate) {
      throw new Error('FLAC: frame rate differs from the stream');
    }
    const headerCrc = crc8(bytes.subarray(start, reader.byte));
    if (reader.read(8) !== headerCrc) throw new Error('FLAC: header CRC-8 mismatch');
    samples.push(...readSubframe(reader, size, bitsPerSample));
    reader.align();
    const frameCrc = crc16(bytes.subarray(start, reader.byte));
    if (reader.read(16) !== frameCrc) throw new Error('FLAC: frame CRC-16 mismatch');
  }
  if (reader.byte !== bytes.length) throw new Error('FLAC: bytes after the last frame');
  return { sampleRate, totalSamples, md5, samples: Int16Array.from(samples) };
}
