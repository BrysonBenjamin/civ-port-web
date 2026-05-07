export interface FractalNoiseOptions {
  readonly octaves?: number;
  readonly frequency?: number;
  readonly lacunarity?: number;
  readonly gain?: number;
}

export type Noise2D = (x: number, y: number) => number;

const PERMUTATION_SIZE = 256;
const DEFAULT_NOISE = createPerlinNoise2D(0);
const GRADIENTS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7071067811865476, 0.7071067811865476],
  [-0.7071067811865476, 0.7071067811865476],
  [0.7071067811865476, -0.7071067811865476],
  [-0.7071067811865476, -0.7071067811865476],
] as const;

export function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function createMulberry32(seed: number): () => number {
  let state = seed | 0;

  return () => {
    let t = (state + 0x6d2b79f5) | 0;
    state = (state + 1) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fade(value: number): number {
  return value * value * value * (value * (value * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function buildPermutation(seed: number): Uint16Array {
  const rand = createMulberry32(seed);
  const values = Array.from({ length: PERMUTATION_SIZE }, (_, index) => index);

  for (let index = values.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(rand() * (index + 1));
    const current = values[index];
    values[index] = values[swapIndex];
    values[swapIndex] = current;
  }

  const permutation = new Uint16Array(PERMUTATION_SIZE * 2);
  values.forEach((value, index) => {
    permutation[index] = value;
    permutation[index + PERMUTATION_SIZE] = value;
  });

  return permutation;
}

function gradientDot(hash: number, x: number, y: number): number {
  const [gx, gy] = GRADIENTS[hash % GRADIENTS.length];
  return gx * x + gy * y;
}

export function normalizeNoise(value: number): number {
  return clampUnit((value + 1) * 0.5);
}

export function createPerlinNoise2D(seed: number): Noise2D {
  const permutation = buildPermutation(seed);

  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const localX = x - x0;
    const localY = y - y0;
    const xi = x0 & 255;
    const yi = y0 & 255;

    const aa = permutation[permutation[xi] + yi];
    const ab = permutation[permutation[xi] + yi + 1];
    const ba = permutation[permutation[xi + 1] + yi];
    const bb = permutation[permutation[xi + 1] + yi + 1];

    const u = fade(localX);
    const v = fade(localY);

    const x1 = lerp(
      gradientDot(aa, localX, localY),
      gradientDot(ba, localX - 1, localY),
      u,
    );
    const x2 = lerp(
      gradientDot(ab, localX, localY - 1),
      gradientDot(bb, localX - 1, localY - 1),
      u,
    );

    return lerp(x1, x2, v);
  };
}

export function fractalNoise2D(
  noise: Noise2D,
  x: number,
  y: number,
  options: FractalNoiseOptions = {},
): number {
  const octaves = options.octaves ?? 4;
  const baseFrequency = options.frequency ?? 1;
  const lacunarity = options.lacunarity ?? 2;
  const gain = options.gain ?? 0.5;

  let amplitude = 1;
  let frequency = baseFrequency;
  let total = 0;
  let amplitudeSum = 0;

  for (let octave = 0; octave < octaves; octave++) {
    total += noise(x * frequency, y * frequency) * amplitude;
    amplitudeSum += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }

  if (amplitudeSum === 0) return 0.5;
  return normalizeNoise(total / amplitudeSum);
}

export function noise2(x: number, y: number): number {
  return fractalNoise2D(DEFAULT_NOISE, x, y, {
    octaves: 3,
    frequency: 1,
    lacunarity: 2,
    gain: 0.5,
  });
}

export function falloff(dist: number): number {
  const t = 1 - Math.min(dist, 1);
  return t * t * (3 - 2 * t);
}
