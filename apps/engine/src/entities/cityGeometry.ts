/**
 * @module cityGeometry
 * @description Shared placeholder geometry for the city podium. Both the
 * district-prop pass (`LowPolySceneProps`) and the runtime `CityManager`
 * source from this module so the visual stays consistent.
 *
 * Dimensions match the `cityPodium` PropShape in `LowPolySceneProps.tsx` —
 * a 6-sided cylinder, 0.5 tall, with a slightly wider base for stability.
 */

import * as THREE from 'three';

const PODIUM_TOP_RADIUS = 0.46;
const PODIUM_BASE_RADIUS = 0.58;
const PODIUM_HEIGHT = 0.5;
const PODIUM_SIDES = 6;

let cachedPodium: THREE.BufferGeometry | null = null;

/**
 * Returns the canonical city podium geometry. Memoized — the returned
 * geometry is shared and must never be mutated after retrieval.
 */
export function getCityPodiumGeometry(): THREE.BufferGeometry {
  if (cachedPodium) return cachedPodium;
  const geometry = new THREE.CylinderGeometry(
    PODIUM_TOP_RADIUS,
    PODIUM_BASE_RADIUS,
    PODIUM_HEIGHT,
    PODIUM_SIDES,
    1,
  );
  // Anchor so y=0 sits at the geometry's base, not its center.
  geometry.translate(0, PODIUM_HEIGHT / 2, 0);
  cachedPodium = geometry;
  return geometry;
}

export const CITY_PODIUM_HEIGHT = PODIUM_HEIGHT;

/** Test-only: dispose cached geometry. */
export function __clearCityGeometryCache(): void {
  if (cachedPodium) {
    cachedPodium.dispose();
    cachedPodium = null;
  }
}
