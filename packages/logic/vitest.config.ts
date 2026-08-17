import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  resolve: {
    alias: [
      // Resolve workspace packages directly to source in the monorepo,
      // bypassing the need for node_modules symlinks in this package.
      { find: "@civ/rules/compiler", replacement: resolve(__dirname, "../rules/src/compiler.ts") },
      { find: "@civ/rules/types", replacement: resolve(__dirname, "../rules/src/types.ts") },
      { find: "@civ/types", replacement: resolve(__dirname, "../types/src/index.ts") },
      { find: "@civ/math", replacement: resolve(__dirname, "../math/src/index.ts") },
      { find: "@civ/rules", replacement: resolve(__dirname, "../rules/src/index.ts") },
      { find: "@civ/content", replacement: resolve(__dirname, "../content/src/index.ts") },
    ],
  },
  test: {
    globals: true,
    environment: "node",
    tsconfig: "./tsconfig.test.json",
  },
});
