#!/usr/bin/env node
/**
 * Fails if a non-npm lockfile is present. npm is the only package manager.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const forbidden = [
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  "bun.lockb",
];

const found = forbidden.filter((name) => existsSync(join(root, name)));

if (found.length > 0) {
  console.error(
    `[check-lockfiles] Mixed package managers detected: ${found.join(", ")}. Remove them and use npm only.`
  );
  process.exit(1);
}

if (!existsSync(join(root, "package-lock.json"))) {
  console.error("[check-lockfiles] package-lock.json is missing. Run npm install.");
  process.exit(1);
}

console.log("[check-lockfiles] OK — npm lockfile only.");
