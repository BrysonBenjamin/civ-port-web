/**
 * @module unitGeometries
 * @description Per-unit-type placeholder geometry resolver for the lowPolyFacets
 * render profile. Each known type_id gets a visually distinct silhouette so
 * SETTLER vs WARRIOR vs SCOUT are readable at a glance.
 *
 * Geometries are memoized on a module-level cache — creating BufferGeometry
 * on every render would leak GPU memory.
 *
 * Default profile units still bucket by type_id but render as a single sphere
 * — `UnitManager` only calls this resolver when `lowPolyUnits` is true.
 */

import * as THREE from 'three';

export type UnitGeometryShape =
  | 'sphere'
  | 'octahedron'
  | 'cone'
  | 'tetrahedron'
  | 'hexPrism'
  | 'cube';

const UNIT_RADIUS = 0.2;

/**
 * type_id → shape mapping. Unknown types fall back to a generic sphere.
 * Civilian units lean toward tall/upright shapes (caravan/wagon silhouette).
 * Military units lean toward angular/pointed shapes.
 */
const UNIT_TYPE_TO_SHAPE: Record<string, UnitGeometryShape> = {
  WARRIOR:   'octahedron',
  SETTLER:   'hexPrism',
  BUILDER:   'tetrahedron',
  ARCHER:    'cone',
  SCOUT:     'sphere',
  SWORDSMAN: 'octahedron',
};

const geometryCache = new Map<UnitGeometryShape, THREE.BufferGeometry>();

function buildGeometry(shape: UnitGeometryShape): THREE.BufferGeometry {
  switch (shape) {
    case 'sphere':
      return new THREE.SphereGeometry(UNIT_RADIUS * 0.95, 12, 8);
    case 'octahedron':
      return new THREE.OctahedronGeometry(UNIT_RADIUS * 1.42, 0);
    case 'cone': {
      // Tall, narrow cone for ARCHER — pointed up like a fletched arrow.
      const geometry = new THREE.ConeGeometry(UNIT_RADIUS * 0.85, UNIT_RADIUS * 2.4, 5, 1);
      geometry.translate(0, UNIT_RADIUS * 0.6, 0);
      return geometry;
    }
    case 'tetrahedron':
      return new THREE.TetrahedronGeometry(UNIT_RADIUS * 1.35, 0);
    case 'hexPrism': {
      // SETTLER: tall 6-sided prism — covered-wagon silhouette.
      // Narrower base than the city podium so they read as different objects.
      const geometry = new THREE.CylinderGeometry(
        UNIT_RADIUS * 0.85,
        UNIT_RADIUS * 1.05,
        UNIT_RADIUS * 2.0,
        6,
        1,
      );
      geometry.translate(0, UNIT_RADIUS * 0.5, 0);
      return geometry;
    }
    case 'cube':
      return new THREE.BoxGeometry(UNIT_RADIUS * 1.5, UNIT_RADIUS * 1.5, UNIT_RADIUS * 1.5);
  }
}

/**
 * Resolve and memoize the geometry for a unit type_id in the lowPolyFacets
 * profile. Returned geometries are shared across all instances — never
 * mutate them after retrieval.
 */
export function resolveLowPolyUnitGeometry(typeId: string): THREE.BufferGeometry {
  const shape = UNIT_TYPE_TO_SHAPE[typeId] ?? 'sphere';
  const cached = geometryCache.get(shape);
  if (cached) return cached;
  const geometry = buildGeometry(shape);
  geometryCache.set(shape, geometry);
  return geometry;
}

/** Expose for tests — clears the memo cache. Not used in production. */
export function __clearUnitGeometryCache(): void {
  for (const geometry of geometryCache.values()) {
    geometry.dispose();
  }
  geometryCache.clear();
}
