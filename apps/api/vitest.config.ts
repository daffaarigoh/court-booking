import { defineConfig } from "vitest/config";
import { WORKERS } from "./test/databases.js";

export default defineConfig({
  test: {
    globalSetup: "./test/global-setup.ts",
    setupFiles: "./test/worker-setup.ts",
    maxWorkers: WORKERS,
    // Loading the app is the slow part, so files on one worker share it.
    isolate: false,
    testTimeout: 30_000,
    hookTimeout: 90_000,
  },
});
