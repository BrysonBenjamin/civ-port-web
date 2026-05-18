import { createMulberry32 } from "@civ/math";
import { WORLDGEN_SUBSTREAM_SEED_CONSTANTS } from "./substreams";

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
  const knownSeed = WORLDGEN_SUBSTREAM_SEED_CONSTANTS[
    label as keyof typeof WORLDGEN_SUBSTREAM_SEED_CONSTANTS
  ];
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
