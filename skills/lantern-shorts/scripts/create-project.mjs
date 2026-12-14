#!/usr/bin/env node
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const template = path.resolve(here, "../templates/project");

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (key !== "--name" && key !== "--out") {
      throw new Error(`Unknown option: ${key}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Expected a value after ${key}`);
    }
    options[key.slice(2)] = value;
    index += 1;
  }
  if (!options.name) throw new Error("Provide a project name with --name.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(options.name)) {
    throw new Error("Project name must use lowercase letters, numbers, and single hyphens.");
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const outputRoot = path.resolve(options.out ?? "projects");
  const destination = path.join(outputRoot, options.name);
  try {
    await readdir(destination);
    throw new Error(`Project already exists: ${destination}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  await mkdir(outputRoot, { recursive: true });
  await cp(template, destination, { recursive: true, errorOnExist: true, force: false });

  const title = options.name
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
  const scriptPath = path.join(destination, "script.md");
  const script = await readFile(scriptPath, "utf8");
  await writeFile(scriptPath, script.replace("{{title}}", title));

  const bridgePath = path.join(destination, "bridge.json");
  const bridge = JSON.parse(await readFile(bridgePath, "utf8"));
  bridge.title = title;
  await writeFile(bridgePath, `${JSON.stringify(bridge, null, 2)}\n`);
  process.stdout.write(`Created project: ${destination}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
