import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    globalSetup: "tests/setup/global.ts",
    setupFiles: ["tests/setup/env.ts", "tests/setup/after.ts"],
    // Test files share one database.
    fileParallelism: false,
  },
});
