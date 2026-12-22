import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, normalizePath } from "vite";

import { assertNoClientSecretLeaks } from "./src/server/config/env";

const apiPort = process.env["PORT"] ?? "3001";
const proxy = {
  "/api": {
    target: `http://127.0.0.1:${apiPort}`,
    changeOrigin: false,
    xfwd: true,
  },
};
const serverSource = normalizePath(fileURLToPath(new URL("./src/server/", import.meta.url)));

export default defineConfig(({ mode }) => {
  assertNoClientSecretLeaks(loadEnv(mode, process.cwd()));

  return {
    plugins: [
      {
        name: "client-server-boundary",
        load(id) {
          if (normalizePath(id).startsWith(serverSource)) {
            this.error("Server modules cannot be included in the client bundle.");
          }
        },
      },
      react(),
      tailwindcss(),
    ],
    resolve: {
      tsconfigPaths: true,
    },
    server: { proxy },
    preview: { proxy },
    build: {
      outDir: "dist",
      emptyOutDir: true,
    },
  };
});
