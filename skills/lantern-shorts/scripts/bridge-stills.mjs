#!/usr/bin/env node
import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const skillRoot = path.resolve(here, "..");
const rendererRoot = path.join(skillRoot, "renderer");
const rendererRequire = createRequire(path.join(rendererRoot, "package.json"));

function parseArgs(args) {
  const options = {
    composition: "LanternShort",
  };
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (key === "--help" || key === "-h") {
      options.help = true;
      continue;
    }
    if (key === "--overwrite") {
      options.overwrite = true;
      continue;
    }
    if (!["--bridge", "--entry", "--composition", "--out"].includes(key)) {
      throw new Error(`Unknown option: ${key}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Expected a value after ${key}`);
    }
    options[key.slice(2)] = value;
    index += 1;
  }
  if (!options.help && !options.bridge) {
    throw new Error("Provide a bridge manifest with --bridge.");
  }
  return options;
}

function usage() {
  return [
    "Render one representative Remotion still for each shot in bridge.json.",
    "",
    "Usage: node scripts/bridge-stills.mjs --bridge <bridge.json> [--out <frames-dir>] [--overwrite]",
    "",
    "Options:",
    "  --entry        Remotion entry point (default: renderer/src/remotion/index.ts)",
    "  --composition  Composition ID (default: LanternShort)",
    "  --out          Output folder (default: <project>/frames/stills)",
    "  --overwrite    Replace stills with matching names",
  ].join("\n");
}

function safeAssetPath(value, label) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new Error(`${label} must be a local relative path.`);
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || path.isAbsolute(value)) {
    throw new Error(`${label} must be a local relative path: ${value}`);
  }
  const segments = value.replace(/\\/g, "/").split("/");
  if (segments.includes("..") || segments.some((segment) => segment === "" || segment === ".")) {
    throw new Error(`${label} must stay inside the project directory: ${value}`);
  }
  return segments;
}

async function stageMediaAssets(bridge, projectDir, publicDir) {
  const mediaPaths = [
    ["character.image", bridge.character?.image],
    ["audio.file", bridge.audio?.file],
  ];
  const copied = new Set();
  for (const [label, value] of mediaPaths) {
    const segments = safeAssetPath(value, label);
    if (!segments) continue;
    const source = path.resolve(projectDir, ...segments);
    const relative = path.relative(projectDir, source);
    if (
      relative === ".." ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative)
    ) {
      throw new Error(`${label} escapes the project directory: ${value}`);
    }
    if (copied.has(relative)) continue;
    const destination = path.join(publicDir, ...segments);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(source, destination);
    copied.add(relative);
  }
}

async function importPackage(name) {
  const resolved = rendererRequire.resolve(name);
  return import(pathToFileURL(resolved).href);
}

async function renderStills(options) {
  const bridgePath = path.resolve(options.bridge);
  const projectDir = path.dirname(bridgePath);
  const bridge = JSON.parse(await readFile(bridgePath, "utf8"));
  if (!bridge || typeof bridge !== "object" || Array.isArray(bridge)) {
    throw new Error("Bridge manifest root must be a JSON object.");
  }
  if (!Array.isArray(bridge.shots) || bridge.shots.length === 0) {
    throw new Error("Bridge manifest must contain at least one shot.");
  }
  if (!Number.isFinite(bridge.duration_seconds) || bridge.duration_seconds <= 0) {
    throw new Error("Bridge duration_seconds must be a positive number.");
  }

  const entryPoint = path.resolve(
    options.entry ?? path.join(rendererRoot, "src", "remotion", "index.ts"),
  );
  const outputDir = path.resolve(
    options.out ?? path.join(projectDir, "frames", "stills"),
  );
  await mkdir(outputDir, { recursive: true });
  const targets = bridge.shots.map((_, index) =>
    path.join(outputDir, `shot-${String(index + 1).padStart(2, "0")}.png`),
  );
  if (!options.overwrite) {
    const existing = [];
    for (const target of targets) {
      try {
        await readFile(target);
        existing.push(target);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    if (existing.length) {
      throw new Error(
        `Stills already exist; pass --overwrite to replace them: ${existing.join(", ")}`,
      );
    }
  }

  const tempAssets = await mkdtemp(path.join(os.tmpdir(), "lantern-remotion-assets-"));
  try {
    await stageMediaAssets(bridge, projectDir, tempAssets);
    const [{ bundle }, { renderStill, selectComposition }] = await Promise.all([
      importPackage("@remotion/bundler"),
      importPackage("@remotion/renderer"),
    ]);
    process.stdout.write("Bundling Remotion composition...\n");
    const serveUrl = await bundle({
      entryPoint,
      rootDir: rendererRoot,
      publicDir: tempAssets,
      webpackOverride: (config) => ({
        ...config,
        resolve: {
          ...config.resolve,
          modules: [
            path.join(rendererRoot, "node_modules"),
            ...(config.resolve?.modules ?? []),
          ],
        },
      }),
      onProgress: (progress) => {
        if (progress === 100) process.stdout.write("Bundle ready.\n");
      },
    });

    for (let index = 0; index < bridge.shots.length; index += 1) {
      const shot = bridge.shots[index];
      if (
        typeof shot?.start_s !== "number" ||
        typeof shot?.end_s !== "number" ||
        !Number.isFinite(shot.start_s) ||
        !Number.isFinite(shot.end_s) ||
        shot.start_s < 0 ||
        shot.end_s <= shot.start_s ||
        shot.end_s > bridge.duration_seconds + 0.02
      ) {
        throw new Error(`Shot ${index + 1} has invalid start_s/end_s values.`);
      }
      const inputProps = { bridge, selectedShotIndex: index };
      const composition = await selectComposition({
        serveUrl,
        id: options.composition,
        inputProps,
        chromiumOptions: { gl: "angle" },
      });
      const frame = Math.min(
        composition.durationInFrames - 1,
        Math.floor(composition.durationInFrames / 2),
      );
      await renderStill({
        composition,
        serveUrl,
        output: targets[index],
        frame,
        inputProps,
        chromiumOptions: { gl: "angle" },
      });
      process.stdout.write(
        `Rendered shot ${index + 1}/${bridge.shots.length}: ${targets[index]}\n`,
      );
    }
  } finally {
    await rm(tempAssets, { recursive: true, force: true });
  }
  return outputDir;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(`${usage()}\n`);
    return;
  }
  const outputDir = await renderStills(options);
  process.stdout.write(`Stills saved to ${outputDir}\n`);
}

main().catch((error) => {
  process.stderr.write(`bridge-stills: ${error.message}\n`);
  process.exitCode = 1;
});
