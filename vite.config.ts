import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

const REACT_PACKAGES = new Set(["react", "react-dom", "scheduler", "react-router", "react-router-dom"]);

const getPackageName = (moduleId: string): string | undefined => {
  const normalized = moduleId.replaceAll("\\", "/");
  const marker = "/node_modules/";
  const start = normalized.lastIndexOf(marker);
  if (start === -1) {
    return undefined;
  }
  const segments = normalized.slice(start + marker.length).split("/");
  return segments[0].startsWith("@") ? `${segments[0]}/${segments[1]}` : segments[0];
};

// https://vitejs.dev/config/
export default defineConfig(() => ({
  server: {
    host: "::",
    port: 8080,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const packageName = getPackageName(id);
          if (!packageName) {
            return undefined;
          }
          // Only pin libraries every route needs. Everything else is left to the
          // bundler so route-specific dependencies stay in their lazy chunks.
          if (REACT_PACKAGES.has(packageName)) {
            return "react-vendor";
          }
          if (packageName.startsWith("@supabase/")) {
            return "supabase-vendor";
          }
          if (packageName.startsWith("@tanstack/")) {
            return "query-vendor";
          }
          if (packageName.startsWith("@radix-ui/") || packageName.startsWith("@floating-ui/")) {
            return "ui-vendor";
          }
          return undefined;
        },
      },
    },
  },
  plugins: [
    react(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
}));
