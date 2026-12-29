import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// Exercise the real workflow step without contacting npm or publishing.
// Keep it inline in release.yml because a re-release checks out an older branch.
const workflow = readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8");
const step = workflow.split("        id: meta\n")[1].split("\n      - name:")[0];
const script = step.split("        run: |\n")[1].split("\n")
  .filter((line) => line.startsWith("          ") || !line.trim())
  .map((line) => line.slice(10)).join("\n");

function resolve({ version, base = version, ref = "", tag = "", existing = [] }) {
  const dir = mkdtempSync(join(tmpdir(), "blend-release-"));
  try {
    mkdirSync(join(dir, "bin"));
    writeFileSync(join(dir, "package.json"), JSON.stringify({
      name: "@juspay/rescript-blend",
      version,
      dependencies: { "@juspay/blend-design-system": base },
    }));
    writeFileSync(join(dir, "bin", "npm"), `#!/bin/bash
case "$1" in
  view) printf '%s\\n' "$EXISTING_VERSIONS" ;;
  install) exit 0 ;;
  *) echo "Unexpected npm command: $*" >&2; exit 1 ;;
esac
`, { mode: 0o755 });
    const output = join(dir, "output");
    writeFileSync(output, "");
    const result = spawnSync("bash", ["-e", "-c", script], {
      cwd: dir, encoding: "utf8",
      env: {
        ...process.env, INPUT_REF: ref, INPUT_DIST_TAG: tag,
        EXISTING_VERSIONS: JSON.stringify(existing), GITHUB_OUTPUT: output,
        PATH: join(dir, "bin") + ":" + process.env.PATH,
      },
    });
    return {
      status: result.status, stderr: result.stderr, stdout: result.stdout,
      output: Object.fromEntries(readFileSync(output, "utf8").trim().split("\n").filter(Boolean).map((line) => line.split("="))),
      packageVersion: JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).version,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const expectSuccess = (result, version, tag, rerelease = false) => {
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.equal(result.output.version, version);
  assert.equal(result.output.tag, tag);
  assert.equal(result.output.rerelease, String(rerelease));
  assert.equal(result.packageVersion, version);
};

test("stable releases keep latest; standard and arbitrary prereleases use beta", () => {
  expectSuccess(resolve({ version: "0.0.37" }), "0.0.37", "latest");
  expectSuccess(resolve({ version: "0.0.37-beta.6" }), "0.0.37-beta.6", "beta");
  expectSuccess(resolve({ version: "0.0.37-preview.1" }), "0.0.37-preview.1", "beta");
  expectSuccess(resolve({ version: "0.0.37-1" }), "0.0.37-1", "beta");
  expectSuccess(resolve({ version: "0.0.37+build-rc" }), "0.0.37+build-rc", "latest");
});

test("explicit latest rejects every prerelease; other overrides remain valid", () => {
  for (const version of ["0.0.37-beta.6", "0.0.37-1", "0.0.37-preview.1"]) {
    const result = resolve({ version, tag: "latest" });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Refusing to publish prerelease/);
  }
  expectSuccess(resolve({ version: "0.0.37-1", tag: "next" }), "0.0.37-1", "next");
});

test("stable-base re-release increments numeric suffix and never selects latest", () => {
  expectSuccess(resolve({
    version: "0.0.37-1", base: "0.0.37", ref: "release/0.0.37",
    existing: ["0.0.37", "0.0.37-1", "0.0.37-3", "0.0.37-beta.9"]
  }), "0.0.37-4", "beta", true);
});

test("numbered prerelease uses a separate numeric identifier", () => {
  expectSuccess(resolve({
    version: "0.0.37-beta.5", ref: "release/beta.5",
    existing: ["0.0.37-beta.5", "0.0.37-beta.6"]
  }), "0.0.37-beta.5.1", "beta", true);
});

test("subsequent prerelease re-releases use the pinned base and count legacy suffixes", () => {
  expectSuccess(resolve({
    version: "0.0.37-beta.5.2", base: "0.0.37-beta.5", ref: "release/beta.5",
    existing: ["0.0.37-beta.5-4", "0.0.37-beta.5.2", "0.0.37-beta.6.9", "0.0.37-beta.50.99"]
  }), "0.0.37-beta.5.5", "beta", true);
});
