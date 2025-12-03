import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      exclude: ["**/node_modules/**", "**/index.ts, ", "vite.config.mts"],
    },
    globals: true,
    restoreMocks: true,
    hookTimeout: 30000, // 30 seconds for database setup operations
    testTimeout: 10000, // 10 seconds for individual tests
    globalSetup: "./src/tests/globalSetup.ts",
    setupFiles: "./src/tests/setupTests.ts",
    env: {
      NODE_ENV: "test",
      BASE_URL: "http://localhost:8050",
      SERVE_DIR: "dist/public",
      GOOGLE_CLIENT_ID: "test-client-id",
      JWT_SECRET: "test-jwt-secret",
    },
  },
  plugins: [tsconfigPaths()],
});
