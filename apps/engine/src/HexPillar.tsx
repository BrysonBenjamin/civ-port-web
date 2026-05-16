import { useMemo } from 'react'
import { MeshStandardNodeMaterial } from 'three/webgpu'
import { color } from 'three/tsl'
import { buildHexPrismGeometry, HEX_PRISM_CAP_RINGS, HEX_PRISM_CAP_SLICES } from './terrain/hexPrismGeometry'

/**
 * HexPillar — First Light test geometry.
 */
export default function HexPillar() {
  const material = useMemo(() => {
    const mat = new MeshStandardNodeMaterial();
    mat.colorNode = color(0x228B22);
    mat.roughness = 0.6;
    mat.metalness = 0.0;
    return mat;
  }, []);

  const geometry = useMemo(
    () =>
      buildHexPrismGeometry({
        radius: 2,
        height: 2,
        capRings: HEX_PRISM_CAP_RINGS,
        capSlices: HEX_PRISM_CAP_SLICES,
      }),
    [],
  );

  return (
    <group>
      <gridHelper args={[20, 20, 0xff0000, 0xffffff]} />
      <mesh position={[0, 1, 0]} castShadow receiveShadow material={material} geometry={geometry} />
    </group>
  );
}
