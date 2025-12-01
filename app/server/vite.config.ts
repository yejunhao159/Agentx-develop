import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  build: {
    target: "node20",
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      formats: ["es"],
      fileName: "index",
    },
    rollupOptions: {
      external: [
        /^node:/,
        // Node.js built-in modules
        "events",
        "path",
        "fs",
        "stream",
        "util",
        "crypto",
        // Express and middleware
        "express",
        "better-sqlite3",
        "bcrypt",
        "cookie-parser",
        "cors",
        // Anthropic SDK
        "@anthropic-ai/sdk",
        "@anthropic-ai/claude-agent-sdk",
        // AgentX framework
        "@deepractice-ai/agentx",
        "@deepractice-ai/agentx-agent",
        "@deepractice-ai/agentx-common",
        "@deepractice-ai/agentx-engine",
        "@deepractice-ai/agentx-node",
        "@deepractice-ai/agentx-types",
        "@deepractice-ai/agentx-app-shared",
      ],
    },
    outDir: "dist",
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      "~": resolve(__dirname, "src"),
    },
  },
});
