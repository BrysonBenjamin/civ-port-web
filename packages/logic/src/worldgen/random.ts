import { createMulberry32 } from "@civ/math";

const KNOWN_SUBSTREAM_CONSTANTS: Record<string, number> = {
  "landmass:macro": 0x1b873593,
  "landmass:relief": 0x85ebca6b,
  "landmass:ridge": 0x6d2b79f5,
  "landmass:volcanic": 0x165667b1,
  "landmass:plates": 0x045d9f3b,
  "climate:moisture": 0xc2b2ae35,
  "climate:temperature": 0x27d4eb2f,
  "hydrology:river": 0x9e3779b9,
  "hydrology:lakes": 0x51c8d00d,
  "hydrology:floodplains": 0x51ed270b,
  "hydrology:resources": 0x7f4a7c15,
};

function hashLabel(label: string): number {
  let hash = 0x811c9dc5;

  for (let index = 0; index < label.length; index += 1) {
    hash ^= label.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash | 0;
}

export function deriveWorldgenSubstreamSeed(
  seed: number,
  label: string,
  ordinal = 0,
): number {
  const knownSeed = KNOWN_SUBSTREAM_CONSTANTS[label];
  if (knownSeed !== undefined) {
    return ((seed | 0) ^ knownSeed ^ Math.imul(ordinal | 0, 0x9e3779b9)) | 0;
  }

  const labelSeed = hashLabel(label);
  let mixed = (seed | 0) ^ labelSeed ^ Math.imul(ordinal | 0, 0x9e3779b9);

  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b);
  mixed ^= mixed >>> 13;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0xc2b2ae35);

  return mixed | 0;
}

export function createWorldgenSubstream(
  seed: number,
  label: string,
  ordinal = 0,
): () => number {
  return createMulberry32(deriveWorldgenSubstreamSeed(seed, label, ordinal));
}
