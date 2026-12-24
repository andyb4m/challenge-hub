import { defineConfig } from "vitest/config";
import path from "path";

/**
 * Security-rules tests. Separate from the main suite because they need a
 * running Firestore emulator: use `npm run test:rules`, which starts one.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts"],
    fileParallelism: false,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
