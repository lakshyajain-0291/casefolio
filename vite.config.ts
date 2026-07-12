import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { contentPlugin } from "./build/content-plugin";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // VITE_CONTENT may come from the shell or from a .env file.
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env };
  const contentDir = env.VITE_CONTENT && env.VITE_CONTENT !== "default" ? env.VITE_CONTENT : ".";
  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [react(), contentPlugin(__dirname, contentDir)],
    resolve: {
      alias: [
        // The content directory: content/, or content/<VITE_CONTENT> (e.g. the demo persona).
        { find: "@content", replacement: path.resolve(__dirname, "content", contentDir) },
      ],
      dedupe: ["react", "react-dom"],
    },
  };
});
