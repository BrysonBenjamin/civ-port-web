import { resolve } from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@civ/rules": resolve(__dirname, "../rules/src/index.ts"),
    },
  },
  test: {
    environment: "node",
  },
});
