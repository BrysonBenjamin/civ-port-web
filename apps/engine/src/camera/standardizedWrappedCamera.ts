import { getWrappedWorldBandOffset } from '@civ/math';
import { HexConstants, type WorldBounds } from '../constants';

export interface CameraAxisFrame {
  readonly centerX: number;
  readonly centerZ: number;
  readonly horizontalUnitX: number;
  readonly horizontalUnitZ: number;
  readonly verticalUnitX: number;
  readonly verticalUnitZ: number;
  readonly horizontalSpan: number;
  readonly horizontalMin: number;
  readonly horizontalMax: number;
  readonly verticalMin: number;
  readonly verticalMax: number;
}

export interface CameraScalarPosition {
  readonly horizontal: number;
  readonly vertical: number;
}

export interface CameraPlanarPosition {
  readonly x: number;
  readonly z: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function projectOntoAxis(x: number, z: number, axisX: number, axisZ: number): number {
  return x * axisX + z * axisZ;
}

function wrapScalar(value: number, span: number): { value: number; wraps: number } {
  if (span <= 0) {
    return { value, wraps: 0 };
  }

  const halfSpan = span / 2;
  let wrapped = value;
  let wraps = 0;

  while (wrapped > halfSpan) {
    wrapped -= span;
    wraps += 1;
  }

  while (wrapped < -halfSpan) {
    wrapped += span;
    wraps -= 1;
  }

  return { value: wrapped, wraps };
}

export function createCameraAxisFrame(
  bounds: WorldBounds,
  mapWidth: number,
): CameraAxisFrame {
  const [horizontalOffsetX, horizontalOffsetZ] = getWrappedWorldBandOffset(
    mapWidth,
    HexConstants.SIZE,
  );
  const horizontalSpan = Math.hypot(horizontalOffsetX, horizontalOffsetZ);
  const horizontalUnitX = horizontalSpan > 0 ? horizontalOffsetX / horizontalSpan : 1;
  const horizontalUnitZ = horizontalSpan > 0 ? horizontalOffsetZ / horizontalSpan : 0;
  const verticalUnitX = -horizontalUnitZ;
  const verticalUnitZ = horizontalUnitX;

  const corners: readonly CameraPlanarPosition[] = [
    { x: bounds.minX, z: bounds.minZ },
    { x: bounds.maxX, z: bounds.minZ },
    { x: bounds.minX, z: bounds.maxZ },
    { x: bounds.maxX, z: bounds.maxZ },
  ];

  const horizontalScalars = corners.map(({ x, z }) => (
    projectOntoAxis(x - bounds.centerX, z - bounds.centerZ, horizontalUnitX, horizontalUnitZ)
  ));
  const verticalScalars = corners.map(({ x, z }) => (
    projectOntoAxis(x - bounds.centerX, z - bounds.centerZ, verticalUnitX, verticalUnitZ)
  ));

  return {
    centerX: bounds.centerX,
    centerZ: bounds.centerZ,
    horizontalUnitX,
    horizontalUnitZ,
    verticalUnitX,
    verticalUnitZ,
    horizontalSpan,
    horizontalMin: Math.min(...horizontalScalars),
    horizontalMax: Math.max(...horizontalScalars),
    verticalMin: Math.min(...verticalScalars),
    verticalMax: Math.max(...verticalScalars),
  };
}

export function projectCameraPosition(
  position: CameraPlanarPosition,
  frame: CameraAxisFrame,
): CameraScalarPosition {
  const offsetX = position.x - frame.centerX;
  const offsetZ = position.z - frame.centerZ;

  return {
    horizontal: projectOntoAxis(
      offsetX,
      offsetZ,
      frame.horizontalUnitX,
      frame.horizontalUnitZ,
    ),
    vertical: projectOntoAxis(
      offsetX,
      offsetZ,
      frame.verticalUnitX,
      frame.verticalUnitZ,
    ),
  };
}

export function composeCameraPosition(
  position: CameraScalarPosition,
  frame: CameraAxisFrame,
): CameraPlanarPosition {
  return {
    x:
      frame.centerX +
      frame.horizontalUnitX * position.horizontal +
      frame.verticalUnitX * position.vertical,
    z:
      frame.centerZ +
      frame.horizontalUnitZ * position.horizontal +
      frame.verticalUnitZ * position.vertical,
  };
}

export function clampVerticalScalar(
  vertical: number,
  frame: CameraAxisFrame,
  margin: number,
): number {
  const maxInset = Math.max(0, (frame.verticalMax - frame.verticalMin) / 2 - 0.5);
  const inset = Math.min(Math.max(0, margin), maxInset);

  return clamp(vertical, frame.verticalMin + inset, frame.verticalMax - inset);
}

export function clampHorizontalScalar(
  horizontal: number,
  frame: CameraAxisFrame,
): number {
  return clamp(horizontal, frame.horizontalMin, frame.horizontalMax);
}

export function normalizeHorizontalScalar(
  horizontal: number,
  frame: CameraAxisFrame,
  wrapEnabled: boolean,
): { value: number; wraps: number } {
  if (!wrapEnabled) {
    return {
      value: clampHorizontalScalar(horizontal, frame),
      wraps: 0,
    };
  }

  return wrapScalar(horizontal, frame.horizontalSpan);
}
