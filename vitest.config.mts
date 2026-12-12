import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup/no_live_anthropic.ts", "tests/setup/facebook_lock_dir.ts"],
  },
});
