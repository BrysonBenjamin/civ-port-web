import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  resolve: {
    alias: {
      // Resolve workspace packages directly to source in the monorepo,
      // bypassing the need for node_modules symlinks in this package.
      "@civ/types": resolve(__dirname, "../types/src/index.ts"),
      "@civ/math": resolve(__dirname, "../math/src/index.ts"),
    },
  },
  test: {
    globals: true,
    environment: "node",
    tsconfig: "./tsconfig.test.json",
  },
});
