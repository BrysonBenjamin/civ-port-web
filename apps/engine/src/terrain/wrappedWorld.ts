import * as THREE from "three";
import { getWrappedWorldBandOffset } from "@civ/math";
import type { WorldgenSettings } from "@civ/types";
import { HexConstants } from "../constants";

export interface WrappedWorldBand {
  readonly key: string;
  readonly x: number;
  readonly z: number;
}

export interface WorldCurvatureSettings {
  readonly enabled: boolean;
  readonly factor: number;
  readonly focusX: number;
  readonly focusZ: number;
}

export function buildWrappedWorldBands(
  width: number,
  worldgen?: Required<WorldgenSettings>,
): readonly WrappedWorldBand[] {
  if (!worldgen?.isWrapped) {
    return [{ key: "center", x: 0, z: 0 }];
  }

  const [bandX, bandZ] = getWrappedWorldBandOffset(width, HexConstants.SIZE);
  return [
    { key: "west", x: -bandX, z: -bandZ },
    { key: "center", x: 0, z: 0 },
    { key: "east", x: bandX, z: bandZ },
  ];
}

export function getCurvedWorldYOffset(
  worldX: number,
  worldZ: number,
  curvature?: WorldCurvatureSettings | null,
): number {
  if (!curvature?.enabled || curvature.factor <= 0) return 0;

  const dx = worldX - curvature.focusX;
  const dz = worldZ - curvature.focusZ;
  return -((dx * dx) + (dz * dz)) * curvature.factor;
}

export function applyWrappedWorldOffset(
  position: THREE.Vector3,
  band: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): THREE.Vector3 {
  const worldX = position.x + band.x;
  const worldZ = position.z + band.z;
  return new THREE.Vector3(
    worldX,
    position.y + getCurvedWorldYOffset(worldX, worldZ, curvature),
    worldZ,
  );
}
