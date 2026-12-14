#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (!["--text", "--text-file", "--out", "--voice-id"].includes(key)) {
      throw new Error(`Unknown option: ${key}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Expected a value after ${key}`);
    }
    options[key.slice(2)] = value;
    index += 1;
  }
  if (options.text && options["text-file"]) {
    throw new Error("Use either --text or --text-file, not both.");
  }
  return options;
}

async function main() {
  if (typeof fetch !== "function") {
    throw new Error("Node.js 20 or later is required.");
  }
  const options = parseArgs(process.argv.slice(2));
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = options["voice-id"] ?? process.env.ELEVENLABS_VOICE_ID;
  if (!apiKey) throw new Error("Set ELEVENLABS_API_KEY in the environment.");
  if (!voiceId) throw new Error("Provide --voice-id or set ELEVENLABS_VOICE_ID.");
  if (!options.text && !options["text-file"]) {
    throw new Error("Provide narration with --text or --text-file.");
  }
  if (!options.out) throw new Error("Provide an output file with --out.");

  const text = options.text ?? (await readFile(options["text-file"], "utf8"));
  if (!text.trim()) throw new Error("Narration text cannot be empty.");

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        Accept: "audio/mpeg",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.55, similarity_boost: 0.7 },
      }),
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 400);
    throw new Error(`ElevenLabs returned HTTP ${response.status}: ${detail}`);
  }

  const outputPath = path.resolve(options.out);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, Buffer.from(await response.arrayBuffer()));
  process.stdout.write(`Saved narration audio: ${outputPath}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
