import { defineConfig } from "vitest/config";
import { resolve } from "node:path";
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  test: {
    globals: true,
    environment: "node",
    exclude: ["tests/e2e/**", "tests/firebase/**", "**/node_modules/**", "**/.nuxt/**", "**/.nuxt-e2e/**", "**/.output/**"],
  },
  resolve: {
    alias: {
      "#shared": resolve(__dirname, "shared"),
      "~": resolve(__dirname, "app"),
      "@": resolve(__dirname, "app"),
    },
  },
});
