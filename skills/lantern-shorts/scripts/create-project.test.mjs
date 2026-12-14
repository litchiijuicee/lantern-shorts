import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const command = path.join(here, "create-project.mjs");
const voiceCommand = path.join(here, "elevenlabs-tts.mjs");
const stillsCommand = path.join(here, "bridge-stills.mjs");

test("creates a complete project packet and substitutes its title", async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lantern-shorts-"));
  try {
    const result = spawnSync(process.execPath, [
      command,
      "--name",
      "moonlit-crossing",
      "--out",
      temporary,
    ]);
    assert.equal(result.status, 0, result.stderr.toString());
    const project = path.join(temporary, "moonlit-crossing");
    const script = await readFile(path.join(project, "script.md"), "utf8");
    const bridge = JSON.parse(await readFile(path.join(project, "bridge.json"), "utf8"));
    const projectFiles = await readdir(project);
    const reportFiles = await readdir(path.join(project, "reports"));
    assert.match(script, /^# Moonlit Crossing/m);
    assert.equal(bridge.title, "Moonlit Crossing");
    const requiredOutputs = [
      "STYLE_BIBLE.md",
      "audio-plan.md",
      "references.md",
      "shots.csv",
      "frames",
      "sheets",
      "reports",
      "audio",
      "renders",
    ];
    for (const required of requiredOutputs) {
      assert.ok(projectFiles.includes(required), `missing project output: ${required}`);
    }
    for (const report of [
      "CONTEXT.md",
      "characters.md",
      "depth.md",
      "grade.md",
      "lighting.md",
      "motion.md",
      "outlines.md",
      "textures.md",
      "audio.md",
      "qc-report.md",
    ]) {
      assert.ok(reportFiles.includes(report), `missing report template: ${report}`);
    }
    assert.match(result.stdout.toString(), /Created project:/);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});

test("ElevenLabs helper fails clearly without credentials and makes no request", () => {
  const result = spawnSync(
    process.execPath,
    [voiceCommand, "--text", "Hello", "--out", "voice.mp3"],
    {
      env: {
        ...process.env,
        ELEVENLABS_API_KEY: "",
        ELEVENLABS_VOICE_ID: "",
      },
    },
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr.toString(), /Set ELEVENLABS_API_KEY/);
});

test("Remotion still helper exposes its usage without needing a render", () => {
  const result = spawnSync(process.execPath, [stillsCommand, "--help"]);
  assert.equal(result.status, 0, result.stderr.toString());
  assert.match(result.stdout.toString(), /Render one representative Remotion still/);
  assert.match(result.stdout.toString(), /--bridge/);
});

test("Remotion still helper rejects media paths outside the project", async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lantern-shorts-"));
  try {
    const bridgePath = path.join(temporary, "bridge.json");
    await writeFile(
      bridgePath,
      JSON.stringify({
        duration_seconds: 3,
        character: { image: "../private.png" },
        shots: [{ start_s: 0, end_s: 3 }],
      }),
    );
    const result = spawnSync(process.execPath, [
      stillsCommand,
      "--bridge",
      bridgePath,
      "--out",
      path.join(temporary, "stills"),
    ]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr.toString(), /character\.image must stay inside the project directory/);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});

test("rejects traversal names and refuses to overwrite an existing project", async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "lantern-shorts-"));
  try {
    const invalid = spawnSync(process.execPath, [
      command,
      "--name",
      "..",
      "--out",
      temporary,
    ]);
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr.toString(), /Project name must/);

    const first = spawnSync(process.execPath, [
      command,
      "--name",
      "quiet-light",
      "--out",
      temporary,
    ]);
    assert.equal(first.status, 0, first.stderr.toString());
    const second = spawnSync(process.execPath, [
      command,
      "--name",
      "quiet-light",
      "--out",
      temporary,
    ]);
    assert.notEqual(second.status, 0);
    assert.match(second.stderr.toString(), /already exists/);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
