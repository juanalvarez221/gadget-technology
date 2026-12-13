/**
 * Preload for offline AI evals under plain Node/tsx.
 * Mirrors vitest.setup.ts so `import "server-only"` is a no-op.
 */
import Module from "node:module";

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === "server-only") {
    return {};
  }
  return originalLoad(request, parent, isMain);
};
