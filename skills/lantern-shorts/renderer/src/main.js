import * as THREE from "three";
import "./style.css";

const canvas = document.querySelector("#scene-canvas");
const stage = document.querySelector("#stage");
const titleInput = document.querySelector("#story-title");
const captionInput = document.querySelector("#caption-text");
const durationInput = document.querySelector("#duration");
const environmentInput = document.querySelector("#environment");
const aspectInput = document.querySelector("#aspect-ratio");
const characterInput = document.querySelector("#character-file");
const audioInput = document.querySelector("#audio-file");
const previewButton = document.querySelector("#preview-button");
const recordButton = document.querySelector("#record-button");
const stopButton = document.querySelector("#stop-button");
const statusTitle = document.querySelector("#status-title");
const statusMessage = document.querySelector("#status-message");
const timeReadout = document.querySelector("#time-readout");
const downloadLink = document.querySelector("#download-link");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 9 / 16, 0.1, 120);
camera.position.set(0, 3.65, 12.5);
camera.lookAt(0, 1.9, 0);

const world = new THREE.Group();
const characterLayer = new THREE.Group();
scene.add(world, characterLayer);
const clock = new THREE.Clock();
const fireflies = [];
const moths = [];
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const paletteOptions = {
  "dawn-meadow": {
    sky: 0x9bc4d2,
    ground: 0x94b19a,
    hill: 0x668d83,
    farHill: 0x829eaa,
    glow: 0xffd69a,
    accent: 0xc89268,
    fog: 0xa9cbd1,
  },
  "moonlit-coast": {
    sky: 0x4c6886,
    ground: 0x697f89,
    hill: 0x344c64,
    farHill: 0x536d85,
    glow: 0xe7d6a5,
    accent: 0x9dc4d3,
    fog: 0x68849a,
  },
  "cloud-garden": {
    sky: 0xb7bdd5,
    ground: 0xb0a9be,
    hill: 0x857f9d,
    farHill: 0xa39cb5,
    glow: 0xffe6bc,
    accent: 0xd5a9a7,
    fog: 0xc5c6d6,
  },
};

const ambient = new THREE.HemisphereLight(0xfff5df, 0x586776, 2.0);
scene.add(ambient);
const keyLight = new THREE.DirectionalLight(0xffe1b5, 3.2);
keyLight.position.set(-4, 8, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const titleCanvas = document.createElement("canvas");
titleCanvas.width = 1024;
titleCanvas.height = 240;
const titleContext = titleCanvas.getContext("2d");
const titleTexture = new THREE.CanvasTexture(titleCanvas);
titleTexture.colorSpace = THREE.SRGBColorSpace;
const captionCanvas = document.createElement("canvas");
captionCanvas.width = 1024;
captionCanvas.height = 180;
const captionContext = captionCanvas.getContext("2d");
const captionTexture = new THREE.CanvasTexture(captionCanvas);
captionTexture.colorSpace = THREE.SRGBColorSpace;
const titleMaterial = new THREE.SpriteMaterial({
  map: titleTexture,
  transparent: true,
  depthTest: false,
  depthWrite: false,
});
const titleSprite = new THREE.Sprite(titleMaterial);
titleSprite.center.set(0.5, 0.5);
titleSprite.position.set(0, 4.1, 2.4);
titleSprite.renderOrder = 10;
characterLayer.add(titleSprite);
const captionSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: captionTexture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }),
);
captionSprite.center.set(0.5, 0.5);
captionSprite.position.set(0, -0.28, 2.5);
captionSprite.renderOrder = 11;
characterLayer.add(captionSprite);

let characterSprite;
let characterTexture;
let characterLoadToken = 0;
let currentAudioUrl;
let audioPlayer;
let audioContext;
let audioDestination;
let audioSource;
let recorder;
let recordingChunks = [];
let recordingUrl;
let recordingMime = "video/webm";
let isRecording = false;
let isPreviewing = false;
let timelineStart = 0;
let elapsed = 0;

function setStatus(title, message, kind = "ready") {
  statusTitle.textContent = title;
  statusMessage.textContent = message;
  statusTitle.dataset.state = kind;
}

function currentDuration() {
  const parsed = Number(durationInput.value);
  return Number.isFinite(parsed) ? Math.min(90, Math.max(3, parsed)) : 12;
}

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  return `00:${String(whole).padStart(2, "0")}`;
}

function setRenderSize() {
  const frameSizes = {
    "9:16": [720, 1280],
    "16:9": [1280, 720],
    "1:1": [1080, 1080],
  };
  const dimensions = frameSizes[aspectInput.value] ?? frameSizes["9:16"];
  renderer.setSize(dimensions[0], dimensions[1], false);
  camera.aspect = dimensions[0] / dimensions[1];
  camera.updateProjectionMatrix();
  const maxWidth = Math.min(stage.parentElement.clientWidth, window.innerWidth <= 760 ? 410 : 730);
  const maxHeight = window.innerHeight * (window.innerWidth <= 760 ? 0.78 : 0.7);
  stage.style.aspectRatio = `${dimensions[0]} / ${dimensions[1]}`;
  stage.style.width = `${Math.max(1, Math.min(maxWidth, maxHeight * camera.aspect))}px`;
  const distance = aspectInput.value === "9:16" ? 12.5 : 11.6;
  camera.position.set(0, 3.65, distance);
  camera.lookAt(0, 1.9, 0);
  const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const visibleWidth = visibleHeight * camera.aspect;
  titleSprite.scale.set(Math.min(visibleWidth * 0.88, 8.5), 1.15, 1);
  captionSprite.scale.set(Math.min(visibleWidth * 0.84, 7.8), 0.78, 1);
  titleSprite.position.y = aspectInput.value === "16:9" ? 4.35 : 4.05;
}

function drawTitle() {
  const context = titleContext;
  context.clearRect(0, 0, titleCanvas.width, titleCanvas.height);
  const title = titleInput.value.trim() || "A Little Light";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.shadowColor = "rgba(25, 34, 48, 0.42)";
  context.shadowBlur = 16;
  context.fillStyle = "#fff8e9";
  let fontSize = 66;
  context.font = `600 ${fontSize}px Georgia, serif`;
  while (context.measureText(title).width > 900 && fontSize > 30) {
    fontSize -= 2;
    context.font = `600 ${fontSize}px Georgia, serif`;
  }
  context.fillText(title, titleCanvas.width / 2, titleCanvas.height / 2);
  context.shadowBlur = 0;
  titleTexture.needsUpdate = true;
}

function drawCaption() {
  const context = captionContext;
  context.clearRect(0, 0, captionCanvas.width, captionCanvas.height);
  const caption = captionInput.value.trim();
  captionSprite.visible = Boolean(caption);
  if (!caption) {
    captionTexture.needsUpdate = true;
    return;
  }

  const maxWidth = 850;
  let fontSize = 34;
  let lines = [];
  do {
    context.font = `500 ${fontSize}px "Segoe UI", sans-serif`;
    lines = [];
    let line = "";
    for (const word of caption.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && context.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    fontSize -= 2;
  } while (lines.length > 2 && fontSize > 20);

  context.fillStyle = "rgba(35, 51, 67, 0.68)";
  context.beginPath();
  context.roundRect(52, 16, 920, 148, 26);
  context.fill();
  context.fillStyle = "#fffaf0";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `500 ${fontSize + 2}px "Segoe UI", sans-serif`;
  const lineHeight = 42;
  const startY = captionCanvas.height / 2 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    context.fillText(line, captionCanvas.width / 2, startY + index * lineHeight, maxWidth);
  });
  captionTexture.needsUpdate = true;
}

function makeMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...options });
}

function addHill(x, y, z, sx, sy, sz, color) {
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    makeMaterial(color),
  );
  hill.position.set(x, y, z);
  hill.scale.set(sx, sy, sz);
  hill.receiveShadow = true;
  world.add(hill);
  return hill;
}

function addTree(x, z, size, palette) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07 * size, 0.12 * size, 0.7 * size, 7),
    makeMaterial(0x665c56),
  );
  trunk.position.set(x, -0.02 + 0.35 * size, z);
  trunk.castShadow = true;
  world.add(trunk);
  const crown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.58 * size, 1),
    makeMaterial(palette.accent),
  );
  crown.position.set(x, 0.72 * size, z);
  crown.scale.set(0.86, 1.15, 0.82);
  crown.castShadow = true;
  world.add(crown);
}

function addMoth(x, y, z, scale, color, index) {
  const moth = new THREE.Group();
  const wingMaterial = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.18,
    roughness: 0.62,
    transparent: true,
    opacity: 0.92,
  });
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 12, 10),
    makeMaterial(0x514b59),
  );
  body.scale.set(0.62, 1.3, 0.7);
  moth.add(body);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), wingMaterial);
    wing.position.set(side * 0.1, 0.035, 0);
    wing.scale.set(1.05, 0.55, 0.18);
    moth.add(wing);
  }
  moth.position.set(x, y, z);
  moth.scale.setScalar(scale);
  world.add(moth);
  moths.push({ group: moth, x, y, z, phase: index * 1.8 });
}

function makeWorld(presetName) {
  for (const child of world.children) {
    child.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      if (Array.isArray(object.material)) {
        for (const material of object.material) material.dispose();
      } else {
        object.material.dispose();
      }
    });
  }
  world.clear();
  fireflies.length = 0;
  moths.length = 0;

  const palette = paletteOptions[presetName] ?? paletteOptions["dawn-meadow"];
  scene.background = new THREE.Color(palette.sky);
  scene.fog = new THREE.Fog(palette.fog, 15, 42);
  keyLight.color.set(palette.glow);

  const groundGeometry = new THREE.PlaneGeometry(100, 100, 48, 48);
  const groundPositions = groundGeometry.attributes.position;
  for (let index = 0; index < groundPositions.count; index += 1) {
    const x = groundPositions.getX(index);
    const y = groundPositions.getY(index);
    groundPositions.setZ(index, -0.2 * Math.sin(x * 0.08) * Math.cos(y * 0.05));
  }
  groundGeometry.computeVertexNormals();
  groundGeometry.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeometry, makeMaterial(palette.ground));
  ground.position.y = -0.55;
  ground.receiveShadow = true;
  world.add(ground);

  addHill(-8, -0.7, -8, 7, 2.4, 3.2, palette.farHill);
  addHill(7, -0.8, -9, 8, 3.1, 3.7, palette.farHill);
  addHill(-4, -0.9, -5, 4.4, 1.9, 2.6, palette.hill);
  addHill(5, -0.9, -5.2, 5, 2.5, 2.4, palette.hill);

  const archMaterial = makeMaterial(palette.accent, { metalness: 0.12 });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.105, 12, 48), archMaterial);
  arch.rotation.x = Math.PI / 2;
  arch.position.set(2.2, 1.1, -3.2);
  arch.castShadow = true;
  world.add(arch);
  const archFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.18, 1.15, 8),
    archMaterial,
  );
  archFoot.position.set(3.2, 0.05, -3.2);
  archFoot.castShadow = true;
  world.add(archFoot);

  for (let index = 0; index < 7; index += 1) {
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.42, 0.09, 7),
      makeMaterial(index % 2 === 0 ? 0xb7b2a1 : 0x908f88),
    );
    stone.position.set(-0.35 + Math.sin(index * 0.8) * 0.56, -0.48, 1.7 - index * 0.8);
    stone.rotation.y = index * 0.62;
    stone.receiveShadow = true;
    world.add(stone);
  }

  addTree(-4.4, -2.7, 1.45, palette);
  addTree(4.5, -1.6, 1.9, palette);
  addTree(-6.3, -5.5, 2.2, palette);

  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 20, 16),
    new THREE.MeshStandardMaterial({
      color: palette.glow,
      emissive: palette.glow,
      emissiveIntensity: 1.8,
      roughness: 0.35,
    }),
  );
  lantern.position.set(-2.2, 1.75, -1.3);
  world.add(lantern);
  const lanternLight = new THREE.PointLight(palette.glow, 28, 8, 2);
  lanternLight.position.copy(lantern.position);
  world.add(lanternLight);

  for (let index = 0; index < 28; index += 1) {
    const material = new THREE.MeshBasicMaterial({
      color: index % 4 === 0 ? 0xfff1cc : palette.glow,
      transparent: true,
      opacity: 0.78,
    });
    const mote = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), material);
    const x = Math.sin(index * 27.1) * 6.2;
    const y = 0.2 + ((index * 0.71) % 3.8);
    const z = -4.5 + Math.cos(index * 13.7) * 3.8;
    mote.position.set(x, y, z);
    world.add(mote);
    fireflies.push({ mesh: mote, x, y, z, phase: index * 0.64 });
  }
  addMoth(2.8, 2.7, 0.4, 1.15, palette.glow, 0);
  addMoth(-2.8, 2.45, -1.6, 0.82, 0xf1d1d2, 1);
}

function makeDefaultCharacterTexture() {
  const characterCanvas = document.createElement("canvas");
  characterCanvas.width = 512;
  characterCanvas.height = 768;
  const context = characterCanvas.getContext("2d");
  context.clearRect(0, 0, 512, 768);
  const halo = context.createRadialGradient(256, 328, 18, 256, 328, 230);
  halo.addColorStop(0, "rgba(255,239,197,0.54)");
  halo.addColorStop(1, "rgba(255,239,197,0)");
  context.fillStyle = halo;
  context.fillRect(0, 70, 512, 520);

  context.fillStyle = "#27374a";
  context.beginPath();
  context.moveTo(210, 348);
  context.quadraticCurveTo(139, 386, 112, 652);
  context.quadraticCurveTo(251, 710, 402, 650);
  context.quadraticCurveTo(365, 402, 302, 345);
  context.closePath();
  context.fill();
  context.fillStyle = "#617e9a";
  context.beginPath();
  context.moveTo(216, 378);
  context.quadraticCurveTo(170, 462, 165, 649);
  context.quadraticCurveTo(263, 680, 349, 645);
  context.quadraticCurveTo(333, 454, 292, 378);
  context.closePath();
  context.fill();

  context.strokeStyle = "#27374a";
  context.lineWidth = 37;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(191, 408);
  context.quadraticCurveTo(117, 500, 101, 563);
  context.stroke();
  context.beginPath();
  context.moveTo(315, 409);
  context.quadraticCurveTo(374, 474, 395, 552);
  context.stroke();
  context.fillStyle = "#e7d2b5";
  context.beginPath();
  context.ellipse(102, 568, 20, 31, -0.4, 0, Math.PI * 2);
  context.ellipse(397, 557, 20, 31, 0.4, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#f3dec2";
  context.beginPath();
  context.ellipse(258, 251, 90, 106, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#42556d";
  context.beginPath();
  context.moveTo(167, 274);
  context.quadraticCurveTo(153, 114, 257, 99);
  context.quadraticCurveTo(357, 103, 351, 276);
  context.quadraticCurveTo(324, 218, 286, 187);
  context.quadraticCurveTo(245, 239, 167, 274);
  context.closePath();
  context.fill();
  context.fillStyle = "#26374c";
  context.beginPath();
  context.moveTo(201, 269);
  context.quadraticCurveTo(218, 252, 235, 269);
  context.moveTo(280, 269);
  context.quadraticCurveTo(297, 252, 314, 269);
  context.strokeStyle = "#26374c";
  context.lineWidth = 8;
  context.stroke();
  context.fillStyle = "#d59b68";
  context.beginPath();
  context.moveTo(257, 222);
  context.lineTo(269, 239);
  context.lineTo(257, 256);
  context.lineTo(245, 239);
  context.closePath();
  context.fill();
  context.strokeStyle = "rgba(255,245,219,0.74)";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(256, 414);
  context.lineTo(256, 602);
  context.stroke();
  context.fillStyle = "#f5e1ba";
  context.beginPath();
  context.arc(256, 431, 8, 0, Math.PI * 2);
  context.fill();
  return new THREE.CanvasTexture(characterCanvas);
}

function setCharacter(file) {
  const loadToken = ++characterLoadToken;
  if (characterSprite) {
    characterLayer.remove(characterSprite);
    characterSprite.material.dispose();
    characterSprite = undefined;
  }
  if (characterTexture) characterTexture.dispose();

  const applyTexture = (texture, width, height) => {
    characterTexture = texture;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.025,
      depthWrite: false,
    });
    characterSprite = new THREE.Sprite(material);
    characterSprite.center.set(0.5, 0);
    const displayHeight = 3.05;
    characterSprite.scale.set(displayHeight * (width / height), displayHeight, 1);
    characterSprite.position.set(0, -0.45, 0.8);
    characterSprite.renderOrder = 2;
    characterLayer.add(characterSprite);
  };

  if (!file) {
    const texture = makeDefaultCharacterTexture();
    applyTexture(texture, 512, 768);
    return;
  }

  const objectUrl = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    if (loadToken !== characterLoadToken) {
      URL.revokeObjectURL(objectUrl);
      return;
    }
    const texture = new THREE.Texture(image);
    applyTexture(texture, image.naturalWidth, image.naturalHeight);
    URL.revokeObjectURL(objectUrl);
  };
  image.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    if (loadToken !== characterLoadToken) return;
    characterInput.value = "";
    document.querySelector("#character-file-name").textContent = "Choose a transparent PNG";
    setStatus("Could not load artwork", "Try a PNG, WebP, or JPEG image.", "error");
  };
  image.src = objectUrl;
}

function prepareAudioRoute() {
  if (!audioPlayer) return undefined;
  if (!audioContext) audioContext = new AudioContext();
  if (!audioSource) {
    audioSource = audioContext.createMediaElementSource(audioPlayer);
    audioDestination = audioContext.createMediaStreamDestination();
    const gain = audioContext.createGain();
    gain.gain.value = 0.9;
    audioSource.connect(gain);
    gain.connect(audioContext.destination);
    gain.connect(audioDestination);
  }
  return audioDestination.stream.getAudioTracks();
}

function setBusy(busy) {
  recordButton.disabled = busy;
  previewButton.disabled = busy;
  titleInput.disabled = busy;
  durationInput.disabled = busy;
  environmentInput.disabled = busy;
  aspectInput.disabled = busy;
  characterInput.disabled = busy;
  audioInput.disabled = busy;
  stopButton.disabled = !busy;
}

function stopPreview() {
  isPreviewing = false;
  previewButton.innerHTML = '<span aria-hidden="true">▶</span> Preview';
}

function startPreview() {
  isPreviewing = true;
  elapsed = 0;
  timelineStart = performance.now();
  previewButton.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pause preview';
}

function stopCapture() {
  if (recorder && recorder.state !== "inactive") recorder.stop();
  if (audioPlayer) audioPlayer.pause();
}

async function beginRecording() {
  if (!("captureStream" in canvas) || typeof MediaRecorder === "undefined") {
    setStatus("Recording is not supported", "Try a recent desktop version of Chrome, Edge, or Firefox.", "error");
    return;
  }
  try {
    const audioTracks = prepareAudioRoute() ?? [];
    if (audioContext?.state === "suspended") await audioContext.resume();
    if (audioPlayer) {
      audioPlayer.currentTime = 0;
      await audioPlayer.play();
    }

    const videoStream = canvas.captureStream(30);
    const stream = new MediaStream([...videoStream.getVideoTracks(), ...audioTracks]);
    const supportedType = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ].find((type) => MediaRecorder.isTypeSupported(type));
    recordingMime = supportedType ?? "";
    recorder = new MediaRecorder(stream, recordingMime ? { mimeType: recordingMime } : undefined);
    recordingChunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) recordingChunks.push(event.data);
    };
    recorder.onerror = () => {
      setBusy(false);
      stopPreview();
      setStatus("Recording failed", "The browser stopped the recording unexpectedly.", "error");
    };
    recorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      if (recordingChunks.length) {
        const blob = new Blob(recordingChunks, { type: recordingMime || "video/webm" });
        if (recordingUrl) URL.revokeObjectURL(recordingUrl);
        recordingUrl = URL.createObjectURL(blob);
        downloadLink.href = recordingUrl;
        downloadLink.download = "lantern-world-short.webm";
        downloadLink.hidden = false;
        setStatus("Your short is ready", "Download the WebM recording below.", "success");
      } else {
        setStatus("No video was captured", "Try recording again in a supported browser.", "error");
      }
      isRecording = false;
      setBusy(false);
      stopPreview();
    };

    downloadLink.hidden = true;
    isRecording = true;
    setBusy(true);
    recorder.start(250);
    startPreview();
    setStatus("Recording your scene", "Keep this tab open until the recording finishes.", "recording");
  } catch (error) {
    setBusy(false);
    stopPreview();
    if (audioPlayer) audioPlayer.pause();
    setStatus("Could not start recording", error.message || "Check browser recording support.", "error");
  }
}

function animate() {
  requestAnimationFrame(animate);
  const wallTime = clock.getElapsedTime();
  if (isRecording || isPreviewing) {
    elapsed = Math.min((performance.now() - timelineStart) / 1000, currentDuration());
    if (elapsed >= currentDuration() && isRecording) stopCapture();
    if (elapsed >= currentDuration() && isPreviewing && !isRecording) stopPreview();
  }
  const baseMotionTime = isRecording || isPreviewing ? elapsed : wallTime * 0.2;
  const motionTime = baseMotionTime * (prefersReducedMotion ? 0.35 : 1);

  for (const mote of fireflies) {
    mote.mesh.position.set(
      mote.x + Math.sin(motionTime * 0.8 + mote.phase) * 0.15,
      mote.y + Math.sin(motionTime * 1.25 + mote.phase) * 0.2,
      mote.z,
    );
  }
  for (const moth of moths) {
    moth.group.position.set(
      moth.x + Math.sin(motionTime * 0.75 + moth.phase) * 0.23,
      moth.y + Math.sin(motionTime * 1.1 + moth.phase) * 0.15,
      moth.z,
    );
    moth.group.rotation.y = Math.sin(motionTime * 1.3 + moth.phase) * 0.24;
    moth.group.rotation.z = Math.sin(motionTime * 2.7 + moth.phase) * 0.1;
  }
  if (characterSprite) {
    characterSprite.position.x = Math.sin(motionTime * 0.65) * 0.08;
    characterSprite.position.y = -0.45 + Math.sin(motionTime * 1.45) * 0.07;
    characterSprite.material.rotation = Math.sin(motionTime * 0.7) * 0.015;
  }
  camera.position.x = Math.sin(motionTime * 0.22) * 0.16;
  camera.lookAt(0, 1.9, 0);
  renderer.render(scene, camera);
  timeReadout.textContent = `${formatTime(elapsed)} / ${formatTime(currentDuration())}`;
}

titleInput.addEventListener("input", drawTitle);
captionInput.addEventListener("input", drawCaption);
durationInput.addEventListener("input", () => {
  timeReadout.textContent = `${formatTime(elapsed)} / ${formatTime(currentDuration())}`;
});
durationInput.addEventListener("change", () => {
  durationInput.value = String(currentDuration());
});
environmentInput.addEventListener("change", () => {
  makeWorld(environmentInput.value);
  setStatus("World changed", "Your scene palette and landscape are updated.");
});
aspectInput.addEventListener("change", () => {
  stage.style.aspectRatio = aspectInput.value.replace(":", " / ");
  setRenderSize();
});
characterInput.addEventListener("change", () => {
  const file = characterInput.files?.[0];
  if (!file) return;
  document.querySelector("#character-file-name").textContent = file.name;
  setCharacter(file);
  setStatus("Character added", "Artwork is placed in the scene as a 2D layer.");
});
audioInput.addEventListener("change", () => {
  const file = audioInput.files?.[0];
  if (!file) return;
  if (audioPlayer) audioPlayer.pause();
  if (currentAudioUrl) URL.revokeObjectURL(currentAudioUrl);
  currentAudioUrl = URL.createObjectURL(file);
  audioPlayer = new Audio(currentAudioUrl);
  audioPlayer.loop = true;
  audioSource = undefined;
  audioDestination = undefined;
  document.querySelector("#audio-file-name").textContent = file.name;
  setStatus("Audio added", "This track will be mixed into the video recording.");
});
previewButton.addEventListener("click", () => {
  if (isPreviewing) {
    stopPreview();
    return;
  }
  startPreview();
  setStatus("Preview playing", "Your scene will loop until it reaches the selected length.");
});
recordButton.addEventListener("click", beginRecording);
stopButton.addEventListener("click", stopCapture);
window.addEventListener("resize", setRenderSize);

makeWorld(environmentInput.value);
setCharacter();
drawTitle();
drawCaption();
setRenderSize();
animate();
