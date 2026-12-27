import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
      restoreMocks: true,
      unstubEnvs: true,
      unstubGlobals: true,
      // The default 5s ceiling produces false failures in the heavy jsdom files
      // (KaTeX in MarkdownContent, the template gallery, the editor suite). Pinning it
      // here keeps `npm test` and CI in agreement, so a red build always means a real failure.
      //
      // 60s is a deliberate ceiling, not a comfortable one: workspace.test.tsx alone runs
      // ~35s, and its slowest test is 6.8s in isolation but exceeds 30s when all 27 jsdom
      // environments contend for CPU. The real fix is to cut the per-file environment cost
      // (vitest suggests pool: "vmThreads" or isolate: false); until then, do not lower this
      // or the suite becomes flaky on a loaded machine.
      testTimeout: 60000,
    },
  }),
);
