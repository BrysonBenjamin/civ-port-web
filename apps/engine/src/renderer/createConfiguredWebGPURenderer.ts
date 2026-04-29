import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { WebGPURenderer } from 'three/webgpu';

export const DEFAULT_TONE_MAPPING_EXPOSURE = 1.15;

export async function createConfiguredWebGPURenderer(
  canvas: HTMLCanvasElement,
  exposure = DEFAULT_TONE_MAPPING_EXPOSURE,
): Promise<WebGPURenderer> {
  const renderer = new WebGPURenderer({ canvas, antialias: true });
  await renderer.init();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.outputColorSpace = SRGBColorSpace;
  return renderer;
}

export function syncRendererExposure(
  renderer: WebGPURenderer,
  exposure: number,
): void {
  renderer.toneMappingExposure = exposure;
}
