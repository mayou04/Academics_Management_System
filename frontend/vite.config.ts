import path from "path";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import yaml from "@modyfi/vite-plugin-yaml";
import { Schema, ValidateEnv } from "@julr/vite-plugin-validate-env";

const schema = {
  VITE_GOOGLE_CLIENT_ID: Schema.string(),
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [tsconfigPaths(), react(), tailwindcss(), yaml(), ValidateEnv({ validator: "builtin", schema })],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@app-types": path.resolve(__dirname, "../types"), // automatically uses index.ts
      "@app-types/enums": path.resolve(__dirname, "../types/enums.ts"), // automatically uses index.ts
      "@shared": path.resolve(__dirname, "../shared"),
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:8050",
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/tests/setupTests.ts",
    css: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/tests/**"],
    },
  },
});
