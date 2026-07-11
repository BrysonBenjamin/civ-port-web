import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { AssetManifest } from '@civ/assets';

interface TiledTextureOptions {
  readonly colorSpace?: THREE.ColorSpace;
}

interface CartographicTextureAssets {
  readonly parchmentTexture: THREE.Texture | null;
  readonly inkCloudMaskTexture: THREE.Texture | null;
  readonly isReady: boolean;
}

const textureCache = new Map<string, THREE.Texture>();

function configureRepeatedTexture(texture: THREE.Texture, options?: TiledTextureOptions): THREE.Texture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  if (options?.colorSpace) {
    texture.colorSpace = options.colorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

function loadTexture(path: string, options?: TiledTextureOptions): Promise<THREE.Texture> {
  const cached = textureCache.get(path);
  if (cached) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(
      path,
      (texture) => {
        const configured = configureRepeatedTexture(texture, options);
        textureCache.set(path, configured);
        resolve(configured);
      },
      undefined,
      reject,
    );
  });
}

export function useTiledTextureAsset(
  path: string,
  options?: TiledTextureOptions,
): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(() => textureCache.get(path) ?? null);

  useEffect(() => {
    let cancelled = false;
    const cached = textureCache.get(path);
    if (cached) {
      setTexture(cached);
      return () => {
        cancelled = true;
      };
    }

    loadTexture(path, options)
      .then((loadedTexture) => {
        if (!cancelled) {
          setTexture(loadedTexture);
        }
      })
      .catch((error) => {
        console.error(`Failed to load texture asset: ${path}`, error);
      });

    return () => {
      cancelled = true;
    };
  }, [options?.colorSpace, path]);

  return texture;
}

export function useCartographicTextureAssets(): CartographicTextureAssets {
  const parchmentTexture = useTiledTextureAsset(AssetManifest.textures.PARCHMENT_BASE, {
    colorSpace: THREE.SRGBColorSpace,
  });
  const inkCloudMaskTexture = useTiledTextureAsset(AssetManifest.textures.INK_CLOUD_MASK);

  return useMemo(
    () => ({
      parchmentTexture,
      inkCloudMaskTexture,
      isReady: parchmentTexture !== null && inkCloudMaskTexture !== null,
    }),
    [inkCloudMaskTexture, parchmentTexture],
  );
}
