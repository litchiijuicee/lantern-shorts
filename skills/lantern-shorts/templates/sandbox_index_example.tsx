import React from "react";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  Composition,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

type BridgeShot = {
  start_s: number;
  end_s: number;
  camera?: string;
  action?: string;
  caption?: string;
};

type BridgeManifest = {
  schema_version: string;
  title: string;
  duration_seconds: number;
  aspect_ratio: "9:16" | "16:9" | "1:1";
  environment: string;
  character?: {
    image?: string;
    height?: number;
  };
  audio?: {
    file?: string;
  };
  shots: BridgeShot[];
};

type SandboxProps = {
  bridge: BridgeManifest;
  selectedShotIndex?: number;
};

const FPS = 30;

const exampleBridge: BridgeManifest = {
  schema_version: "1.0",
  title: "A Light Across the Valley",
  duration_seconds: 30,
  aspect_ratio: "9:16",
  environment: "dawn-meadow",
  character: { image: "", height: 2.8 },
  audio: { file: "" },
  shots: [
    {
      start_s: 0,
      end_s: 30,
      camera: "slow push-in",
      action: "A traveler follows a drifting light toward the ridge.",
      caption: "",
    },
  ],
};

const paletteFor = (environment: string) => {
  if (environment === "moonlit-coast") {
    return { sky: "#263c5c", ground: "#496d7c", glow: "#c5e8e4", hill: "#38566c" };
  }
  if (environment === "cloud-garden") {
    return { sky: "#a7bfd2", ground: "#8aa9a4", glow: "#fff0c8", hill: "#718e9a" };
  }
  return { sky: "#8ab2c3", ground: "#688b7b", glow: "#ffe3ae", hill: "#55766f" };
};

const resolveShotIndex = (shots: BridgeShot[], seconds: number) => {
  const found = shots.findIndex(
    (shot) => seconds >= shot.start_s && seconds < shot.end_s,
  );
  return found < 0 ? Math.max(0, shots.length - 1) : found;
};

const World = ({
  environment,
  frame,
}: {
  environment: string;
  frame: number;
}) => {
  const { width, height } = useVideoConfig();
  const palette = paletteFor(environment);
  const drift = Math.sin(frame / 150) * 0.18;

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [drift, 1.1, 10], fov: 36 }}
      style={{ backgroundColor: palette.sky }}
    >
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.sky, 11, 30]} />
      <ambientLight intensity={1.4} />
      <directionalLight
        color={palette.glow}
        intensity={2.2}
        position={[-4, 7, 5]}
      />
      <pointLight color={palette.glow} intensity={24} distance={15} position={[2, 1, 1]} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, 0]}>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color={palette.ground} roughness={1} />
      </mesh>
      <mesh position={[-3.4, -0.75, -5]} scale={[4.2, 1.7, 1.6]}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshStandardMaterial color={palette.hill} roughness={1} />
      </mesh>
      <mesh position={[3.6, -0.8, -7]} scale={[5.2, 2.1, 1.8]}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshStandardMaterial color={palette.hill} roughness={1} />
      </mesh>
      <mesh position={[0.8, 1.15, -3.2]} rotation={[0.08, 0.1, 0]}>
        <torusGeometry args={[1.8, 0.12, 12, 72]} />
        <meshStandardMaterial
          color={palette.glow}
          emissive={palette.glow}
          emissiveIntensity={0.45}
          roughness={0.8}
        />
      </mesh>
      {Array.from({ length: 18 }, (_, index) => {
        const x = ((index * 37) % 17) - 8;
        const y = ((index * 23) % 12) - 2;
        const z = -((index * 13) % 12) - 1;
        const pulse = 0.045 + ((Math.sin(frame / 18 + index) + 1) * 0.025);
        return (
          <mesh key={index} position={[x + drift, y, z]} scale={pulse}>
            <sphereGeometry args={[1, 8, 8]} />
            <meshBasicMaterial color={palette.glow} />
          </mesh>
        );
      })}
    </ThreeCanvas>
  );
};

const LanternShort: React.FC<SandboxProps> = ({ bridge, selectedShotIndex }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const index =
    selectedShotIndex === undefined
      ? resolveShotIndex(bridge.shots, frame / fps)
      : Math.min(selectedShotIndex, bridge.shots.length - 1);
  const shot = bridge.shots[index];
  const shotStartFrame =
    selectedShotIndex === undefined ? Math.round(shot.start_s * fps) : 0;
  const localFrame = Math.max(0, frame - shotStartFrame);
  const entrance = interpolate(localFrame, [0, 18], [0, 1], {
    extrapolateRight: "clamp",
  });
  const bob = Math.sin(localFrame / 17) * 10;
  const background = paletteFor(bridge.environment);
  const characterImage = bridge.character?.image?.replace(/^\/+/, "");
  const audioFile = bridge.audio?.file?.replace(/^\/+/, "");
  const characterHeight = Math.max(
    18,
    Math.min(72, ((bridge.character?.height ?? 2.8) / 5) * 100),
  );
  const caption = shot.caption || "";
  const shotAudioOffset =
    selectedShotIndex === undefined ? 0 : Math.round(shot.start_s * fps);

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        background: `linear-gradient(${background.sky}, ${background.ground})`,
        color: "#fffaf0",
        fontFamily: "Georgia, 'Times New Roman', serif",
      }}
    >
      <World environment={bridge.environment} frame={frame} />
      {characterImage ? (
        <Img
          src={staticFile(characterImage)}
          alt="2D story character"
          style={{
            position: "absolute",
            width: "54%",
            height: `${characterHeight}%`,
            left: "23%",
            bottom: "12%",
            objectFit: "contain",
            objectPosition: "bottom",
            opacity: entrance,
            transform: `translateY(${bob}px)`,
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "50%",
            bottom: "13%",
            width: "20%",
            height: "28%",
            borderRadius: "48% 48% 18% 18%",
            background: "linear-gradient(145deg, #f8e6c6, #a18c83)",
            boxShadow: `0 0 42px ${background.glow}`,
            opacity: entrance,
            transform: `translate(-50%, ${bob}px)`,
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          inset: "6% 8% auto",
          textAlign: "center",
          fontSize: Math.round(width * 0.052),
          letterSpacing: "0.08em",
          textShadow: "0 2px 18px #172333",
          opacity: entrance,
        }}
      >
        {bridge.title}
      </div>
      {caption ? (
        <div
          style={{
            position: "absolute",
            left: "8%",
            right: "8%",
            bottom: "7%",
            padding: "0.65em 0.85em",
            borderRadius: 16,
            background: "rgba(18, 30, 42, 0.72)",
            textAlign: "center",
            fontSize: Math.round(Math.min(width, height) * 0.035),
            lineHeight: 1.35,
          }}
        >
          {caption}
        </div>
      ) : null}
      {audioFile ? (
        <Audio
          src={staticFile(audioFile)}
          startFrom={shotAudioOffset}
          volume={0.75}
        />
      ) : null}
    </AbsoluteFill>
  );
};

const calculateMetadata: CalculateMetadataFunction<SandboxProps> = ({
  props,
}) => {
  const selectedShot =
    props.selectedShotIndex === undefined
      ? undefined
      : props.bridge.shots[props.selectedShotIndex];
  const seconds = selectedShot
    ? selectedShot.end_s - selectedShot.start_s
    : props.bridge.duration_seconds;
  const dimensions =
    props.bridge.aspect_ratio === "16:9"
      ? { width: 1280, height: 720 }
      : props.bridge.aspect_ratio === "1:1"
        ? { width: 1080, height: 1080 }
        : { width: 720, height: 1280 };

  return {
    ...dimensions,
    fps: FPS,
    durationInFrames: Math.max(1, Math.round(seconds * FPS)),
  };
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="LanternShort"
    component={LanternShort}
    durationInFrames={exampleBridge.duration_seconds * FPS}
    fps={FPS}
    width={720}
    height={1280}
    defaultProps={{ bridge: exampleBridge }}
    calculateMetadata={calculateMetadata}
  />
);

export default RemotionRoot;
