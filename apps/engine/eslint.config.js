import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    // three/tsl node factories (vec3, color, equal, mix, ...) return types that
    // don't compose the way their call sites need — the project has been casting
    // through `any` at TSL call sites since 1cb95c0. Scoped here instead of
    // disabled per-line across ~100 call sites in these TSL-heavy files.
    files: [
      'src/TileGrid.tsx',
      'src/ParchmentBackground.tsx',
      'src/renderer/materials/SplatMaterial.ts',
      'src/terrain/SplineManager.tsx',
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
])
