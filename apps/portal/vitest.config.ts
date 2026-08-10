import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "src"),
      "@civ/assets": path.resolve(rootDir, "../../packages/assets/src/index.ts"),
      "@civ/content": path.resolve(rootDir, "../../packages/content/src/index.ts"),
      "@civ/logic": path.resolve(rootDir, "../../packages/logic/src/index.ts"),
      "@civ/math": path.resolve(rootDir, "../../packages/math/src/index.ts"),
      "@civ/protocol": path.resolve(rootDir, "../../packages/protocol/src/index.ts"),
      "@civ/types": path.resolve(rootDir, "../../packages/types/src/index.ts"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
  },
});
