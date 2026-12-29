import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/@firebase/firestore/"))
            return "firestore";
          if (id.includes("/node_modules/@firebase/auth/")) return "auth";
        },
      },
    },
  },
});
