export type AspectRatio = "9:16" | "16:9" | "1:1";
export type WorldPreset = "dawn-meadow" | "moonlit-coast" | "cloud-garden";

export interface StoryShot {
  start_s: number;
  end_s: number;
  camera?: string;
  action?: string;
  caption?: string;
}

export interface StoryConfig {
  schema_version: "1.0";
  title: string;
  duration_seconds: number;
  aspect_ratio: AspectRatio;
  environment: WorldPreset;
  character?: {
    image?: string;
    height?: number;
  };
  audio?: {
    file?: string;
  };
  shots: StoryShot[];
}

const aspectRatios: AspectRatio[] = ["9:16", "16:9", "1:1"];
const worldPresets: WorldPreset[] = ["dawn-meadow", "moonlit-coast", "cloud-garden"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberInRange(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${label} must be a finite number between ${min} and ${max}.`);
  }
  return value;
}

function isLocalAssetPath(value: string): boolean {
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(value);
  return !value.startsWith("//") && (!hasScheme || /^(blob|data):/i.test(value));
}

export function parseStoryConfig(value: unknown): StoryConfig {
  if (!isRecord(value) || value.schema_version !== "1.0") {
    throw new Error("Story config must be an object with schema_version '1.0'.");
  }
  if (typeof value.title !== "string" || !value.title.trim()) {
    throw new Error("Story title must be a non-empty string.");
  }
  const duration = numberInRange(value.duration_seconds, "duration_seconds", 3, 90);
  if (!aspectRatios.includes(value.aspect_ratio as AspectRatio)) {
    throw new Error("aspect_ratio must be 9:16, 16:9, or 1:1.");
  }
  if (!worldPresets.includes(value.environment as WorldPreset)) {
    throw new Error("environment must be a supported original world preset.");
  }

  const character = value.character;
  if (character !== undefined && !isRecord(character)) {
    throw new Error("character must be an object when provided.");
  }
  if (isRecord(character)) {
    if (character.image !== undefined && typeof character.image !== "string") {
      throw new Error("character.image must be a local image path.");
    }
    if (typeof character.image === "string" && !isLocalAssetPath(character.image)) {
      throw new Error("character.image must not point to a remote URL.");
    }
    if (character.height !== undefined) {
      numberInRange(character.height, "character.height", 0.5, 6);
    }
  }

  if (!Array.isArray(value.shots) || value.shots.length === 0) {
    throw new Error("shots must be a non-empty array.");
  }
  const shots: StoryShot[] = [];
  let previousEnd = 0;
  for (const [index, item] of value.shots.entries()) {
    if (!isRecord(item)) throw new Error(`shots[${index}] must be an object.`);
    const start = numberInRange(item.start_s, `shots[${index}].start_s`, 0, duration);
    const end = numberInRange(item.end_s, `shots[${index}].end_s`, 0, duration);
    if (end <= start || start < previousEnd) {
      throw new Error(`shots[${index}] must have a positive, non-overlapping time range.`);
    }
    for (const field of ["camera", "action", "caption"] as const) {
      if (item[field] !== undefined && typeof item[field] !== "string") {
        throw new Error(`shots[${index}].${field} must be a string.`);
      }
    }
    shots.push({
      start_s: start,
      end_s: end,
      camera: item.camera as string | undefined,
      action: item.action as string | undefined,
      caption: item.caption as string | undefined,
    });
    previousEnd = end;
  }

  const audio = value.audio;
  if (audio !== undefined && !isRecord(audio)) {
    throw new Error("audio must be an object when provided.");
  }
  if (isRecord(audio) && audio.file !== undefined && typeof audio.file !== "string") {
    throw new Error("audio.file must be a local audio path.");
  }
  if (isRecord(audio) && typeof audio.file === "string" && !isLocalAssetPath(audio.file)) {
    throw new Error("audio.file must not point to a remote URL.");
  }

  return {
    schema_version: "1.0",
    title: value.title.trim(),
    duration_seconds: duration,
    aspect_ratio: value.aspect_ratio as AspectRatio,
    environment: value.environment as WorldPreset,
    character: isRecord(character)
      ? {
          image: character.image as string | undefined,
          height: character.height as number | undefined,
        }
      : undefined,
    audio: isRecord(audio) ? { file: audio.file as string | undefined } : undefined,
    shots,
  };
}

export function storyTime(config: StoryConfig, seconds: number): number {
  return Math.min(config.duration_seconds, Math.max(0, seconds));
}

export function activeShotAt(config: StoryConfig, seconds: number): StoryShot | undefined {
  const time = storyTime(config, seconds);
  return config.shots.find((shot) => time >= shot.start_s && time < shot.end_s)
    ?? config.shots[config.shots.length - 1];
}
