import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const fromRoot = (relativePath: string) => fileURLToPath(new URL(relativePath, import.meta.url))
const WORKSPACE_PACKAGES = {
  '@civ/types': fromRoot('../../packages/types/src/index.ts'),
  '@civ/math': fromRoot('../../packages/math/src/index.ts'),
  '@civ/logic': fromRoot('../../packages/logic/src/index.ts'),
  '@civ/protocol': fromRoot('../../packages/protocol/src/index.ts'),
  '@civ/assets': fromRoot('../../packages/assets/src/index.ts'),
} as const

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: WORKSPACE_PACKAGES,
  },
  build: { target: 'esnext' },
  optimizeDeps: {
    exclude: Object.keys(WORKSPACE_PACKAGES),
    esbuildOptions: { target: 'esnext' },
  },
})
