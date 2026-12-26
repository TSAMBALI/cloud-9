import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Volume2,
  VolumeX,
  Sun,
  Sunset,
  Moon,
  Sunrise,
  CloudRain,
  CloudSnow,
  CloudOff,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { OmniverseBridge, type TimeOfDay, type WeatherMode } from './OmniverseBridge';

// Module-scope reusable helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _targetColor = new THREE.Color();

// ECG-style dynamical heartbeat waveform normalized ~[0, 1]
function heartbeatValue(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  // P wave
  if (p >= 0.1 && p < 0.2) return 0.16 * Math.sin(((p - 0.1) / 0.1) * Math.PI);
  // Q dip
  if (p >= 0.25 && p < 0.28) return -0.18 * Math.sin(((p - 0.25) / 0.03) * Math.PI);
  // R spike
  if (p >= 0.28 && p < 0.34) return 1.0 * Math.sin(((p - 0.28) / 0.06) * Math.PI);
  // S dip
  if (p >= 0.34 && p < 0.38) return -0.28 * Math.sin(((p - 0.34) / 0.04) * Math.PI);
  // T wave
  if (p >= 0.48 && p < 0.64) return 0.28 * Math.sin(((p - 0.48) / 0.16) * Math.PI);
  return 0;
}

// Procedural European Union Flag texture (12 gold 5-pointed stars on reflex blue)
function createEUFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#003399';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle fabric weave gradient
  const weave = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  weave.addColorStop(0, 'rgba(255,255,255,0.06)');
  weave.addColorStop(0.5, 'rgba(0,0,0,0.06)');
  weave.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = weave;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 12 stars arranged in a circle (radius = 1/3 height)
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const ringR = canvas.height / 3;
  const starR = canvas.height / 18;
  const innerR = starR * 0.382;

  ctx.fillStyle = '#FFCC00';
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12 - Math.PI / 2;
    const sx = cx + Math.cos(angle) * ringR;
    const sy = cy + Math.sin(angle) * ringR;
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = p % 2 === 0 ? starR : innerR;
      const a = (p * Math.PI) / 5 - Math.PI / 2;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Procedural cobblestone plaza texture
function createCobbleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6B7280';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 16;
  const cw = 512 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw / 2;
    for (let c = -1; c <= cols; c++) {
      const shade = 135 + ((r * 37 + c * 19) % 36);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
      ctx.fillRect(c * cw + offset + 2, r * ch + 2, cw - 4, ch - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// Web Audio API synthesizer for Ode to Joy (EU Anthem)
const ODE_NOTES: [number, number][] = [
  [329.63, 0.45], [329.63, 0.45], [349.23, 0.45], [392.00, 0.45],
  [392.00, 0.45], [349.23, 0.45], [329.63, 0.45], [293.66, 0.45],
  [261.63, 0.45], [261.63, 0.45], [293.66, 0.45], [329.63, 0.45],
  [329.63, 0.68], [293.66, 0.22], [293.66, 0.90],
  [329.63, 0.45], [329.63, 0.45], [349.23, 0.45], [392.00, 0.45],
  [392.00, 0.45], [349.23, 0.45], [329.63, 0.45], [293.66, 0.45],
  [261.63, 0.45], [261.63, 0.45], [293.66, 0.45], [329.63, 0.45],
  [293.66, 0.68], [261.63, 0.22], [261.63, 0.90],
];

const TIME_PRESETS: Record<
  TimeOfDay,
  { bg: number; fog: number; sunColor: number; sunInt: number; sunPos: [number, number, number]; hemiSky: number; hemiGround: number; hemiInt: number; windowEmissive: number }
> = {
  dawn: { bg: 0x3b486b, fog: 0x4b5878, sunColor: 0xffc79b, sunInt: 2.0, sunPos: [-28, 16, 18], hemiSky: 0x9bb3dc, hemiGround: 0x3c342f, hemiInt: 0.75, windowEmissive: 0.45 },
  day: { bg: 0x89b4de, fog: 0xa4c6e7, sunColor: 0xfff5e4, sunInt: 2.8, sunPos: [26, 40, 22], hemiSky: 0xcbe2ff, hemiGround: 0x4c5848, hemiInt: 0.95, windowEmissive: 0.08 },
  sunset: { bg: 0x3d3350, fog: 0x6f4e5d, sunColor: 0xff9b62, sunInt: 2.5, sunPos: [30, 12, -20], hemiSky: 0xe6a17c, hemiGround: 0x2d2a32, hemiInt: 0.68, windowEmissive: 0.85 },
  night: { bg: 0x0b1120, fog: 0x0e1628, sunColor: 0x7ba4e8, sunInt: 0.75, sunPos: [-20, 26, -18], hemiSky: 0x2e426c, hemiGround: 0x111827, hemiInt: 0.42, windowEmissive: 1.55 },
};

export const MetaXRStudio: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);
  const ecgCanvasRef = useRef<HTMLCanvasElement>(null);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [bpm, setBpm] = useState<number>(72);
  const [anthemPlaying, setAnthemPlaying] = useState<boolean>(false);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  const timeRef = useRef<TimeOfDay>(timeOfDay);
  const weatherRef = useRef<WeatherMode>(weather);
  const bpmRef = useRef<number>(bpm);
  const resetCamRef = useRef<(() => void) | null>(null);

  // Audio playback refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioTimerRef = useRef<number | null>(null);

  useEffect(() => {
    timeRef.current = timeOfDay;
  }, [timeOfDay]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  // Procedural Web Audio API Ode to Joy loop
  useEffect(() => {
    if (!anthemPlaying) {
      if (audioTimerRef.current !== null) {
        window.clearTimeout(audioTimerRef.current);
        audioTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;
    let noteIdx = 0;
    let cancelled = false;

    const scheduleNext = () => {
      if (cancelled || ctx.state === 'closed') return;
      const [freq, dur] = ODE_NOTES[noteIdx % ODE_NOTES.length];
      noteIdx++;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 0.5, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.95);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + dur);
      osc2.stop(now + dur);

      audioTimerRef.current = window.setTimeout(scheduleNext, dur * 1000);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (audioTimerRef.current !== null) {
        window.clearTimeout(audioTimerRef.current);
        audioTimerRef.current = null;
      }
      ctx.close().catch(() => {});
    };
  }, [anthemPlaying]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) {
        setWebglError('WebGL2 is unavailable in this browser environment.');
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setWebglError('Unable to initialize 3D WebGL viewport.');
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context was lost. Please switch tabs or reload to restore the 3D scene.');
    };
    const onContextRestored = () => setWebglError(null);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const initialPreset = TIME_PRESETS[timeRef.current];
    scene.background = new THREE.Color(initialPreset.bg);
    scene.fog = new THREE.FogExp2(initialPreset.fog, 0.012);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 220);
    camera.position.set(22, 18, 26);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 8;
    controls.maxDistance = 64;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.target.set(0, 1.5, 0);
    controls.update();

    resetCamRef.current = () => {
      camera.position.set(22, 18, 26);
      controls.target.set(0, 1.5, 0);
      controls.update();
    };

    // Lighting rig (warm key + cool hemisphere fill + subtle rim)
    const hemiLight = new THREE.HemisphereLight(initialPreset.hemiSky, initialPreset.hemiGround, initialPreset.hemiInt);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialPreset.sunColor, initialPreset.sunInt);
    keyLight.position.set(...initialPreset.sunPos);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 110;
    const d = 28;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9dc2ff, 0.55);
    rimLight.position.set(-20, 14, -22);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const cobbleTex = createCobbleTexture(maxAniso);
    const euFlagTex = createEUFlagTexture(maxAniso);

    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometriesToDispose.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materialsToDispose.push(m);
      return m;
    };

    // Extended natural ground plane (prevents boxed void)
    const terrainMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.94, metalness: 0.0 }));
    const terrain = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(120, 48)), terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.08;
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Central cobblestone town plaza
    const plazaMat = trackMat(new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.85, metalness: 0.05 }));
    const plaza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.16, 28)), plazaMat);
    plaza.position.y = 0;
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Reflective canal across the south/front side
    const canalMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1a567a,
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const canal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(88, 0.06, 5.2)), canalMat);
    canal.position.set(0, -0.01, 10.2);
    canal.receiveShadow = true;
    scene.add(canal);

    // Canal stone banks
    const stoneTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f98a6, roughness: 0.82, metalness: 0.04 }));
    for (const z of [7.55, 12.85]) {
      const bank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30, 0.28, 0.45)), stoneTrimMat);
      bank.position.set(0, 0.14, z);
      bank.receiveShadow = true;
      scene.add(bank);
    }

    // Two composite bridges over canal
    for (const bx of [-6.5, 6.5]) {
      const bridge = new THREE.Group();
      const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.22, 6.0)), stoneTrimMat);
      deck.position.set(bx, 0.34, 10.2);
      deck.castShadow = true;
      deck.receiveShadow = true;
      bridge.add(deck);

      const railMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 }));
      for (const side of [-1.45, 1.45]) {
        const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.55, 5.8)), railMat);
        rail.position.set(bx + side, 0.72, 10.2);
        rail.castShadow = true;
        bridge.add(rail);
      }
      scene.add(bridge);
    }

    // Central Civic Glass Pavilion (multi-part composite)
    const pavilion = new THREE.Group();
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.42, 7.6)), stoneTrimMat);
    plinth.position.set(0, 0.29, -0.5);
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    pavilion.add(plinth);

    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xaad4f5,
        roughness: 0.08,
        metalness: 0.05,
        transmission: isSoftwareGl ? 0 : 0.72,
        transparent: true,
        opacity: isSoftwareGl ? 0.38 : 0.9,
        ior: 1.5,
        thickness: 0.4,
        depthWrite: false,
      })
    );
    const glassBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 3.6, 6.2)), glassMat);
    glassBox.position.set(0, 2.3, -0.5);
    glassBox.renderOrder = 2;
    pavilion.add(glassBox);

    const timberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b6e44, roughness: 0.68, metalness: 0.02 }));
    const columnGeo = trackGeo(new THREE.BoxGeometry(0.32, 3.8, 0.32));
    for (const cx of [-4.15, -1.4, 1.4, 4.15]) {
      for (const cz of [-3.65, 2.65]) {
        const col = new THREE.Mesh(columnGeo, timberMat);
        col.position.set(cx, 2.35, cz);
        col.castShadow = true;
        pavilion.add(col);
      }
    }

    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x263449, roughness: 0.42, metalness: 0.62 }));
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.8, 0.34, 7.8)), roofMat);
    roof.position.set(0, 4.3, -0.5);
    roof.castShadow = true;
    pavilion.add(roof);

    const coreMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x1e6ea8, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.6 }));
    const innerHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.3, 1.1, 16)), coreMat);
    innerHub.position.set(0, 1.05, -0.5);
    pavilion.add(innerHub);
    scene.add(pavilion);

    // European Townhouses surrounding the plaza
    const windowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe4a8,
        emissive: 0xffb347,
        emissiveIntensity: initialPreset.windowEmissive,
        roughness: 0.25,
        metalness: 0.2,
      })
    );
    const roofTerracotta = trackMat(new THREE.MeshStandardMaterial({ color: 0x9f4f38, roughness: 0.82, metalness: 0.04 }));
    const roofSlate = trackMat(new THREE.MeshStandardMaterial({ color: 0x3c4554, roughness: 0.68, metalness: 0.25 }));

    const houseSpecs = [
      { x: -10.5, z: -8.5, w: 4.8, h: 6.2, d: 4.4, wall: 0xd9cfc0, roof: 'terracotta' },
      { x: -5.4, z: -9.8, w: 4.4, h: 7.4, d: 4.6, wall: 0xc8c0b4, roof: 'slate' },
      { x: 5.4, z: -9.8, w: 4.5, h: 6.8, d: 4.5, wall: 0xd6cbb8, roof: 'terracotta' },
      { x: 10.6, z: -8.6, w: 4.6, h: 5.8, d: 4.4, wall: 0xbec2c8, roof: 'slate' },
      { x: -11.4, z: -2.0, w: 4.2, h: 5.5, d: 5.2, wall: 0xd3c4ae, roof: 'terracotta' },
      { x: -11.2, z: 3.8, w: 4.4, h: 6.4, d: 4.8, wall: 0xc8cdd4, roof: 'slate' },
      { x: 11.4, z: -2.0, w: 4.4, h: 6.0, d: 5.0, wall: 0xd8cbb6, roof: 'terracotta' },
      { x: 11.2, z: 3.8, w: 4.3, h: 5.2, d: 4.8, wall: 0xc7bfb2, roof: 'slate' },
      { x: -6.5, z: 16.5, w: 5.0, h: 4.8, d: 4.2, wall: 0xd4c8b5, roof: 'terracotta' },
      { x: 6.5, z: 16.5, w: 5.2, h: 5.4, d: 4.2, wall: 0xc1c7d0, roof: 'slate' },
    ];

    const winGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.9, 0.12));

    houseSpecs.forEach((h) => {
      const grp = new THREE.Group();
      const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: h.wall, roughness: 0.88, metalness: 0.02 }));
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(h.w, h.h, h.d)), wallMat);
      body.position.y = h.h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);

      const pitchedRoof = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(Math.max(h.w, h.d) * 0.72, 2.1, 4)),
        h.roof === 'terracotta' ? roofTerracotta : roofSlate
      );
      pitchedRoof.rotation.y = Math.PI / 4;
      pitchedRoof.position.y = h.h + 1.05;
      pitchedRoof.castShadow = true;
      grp.add(pitchedRoof);

      const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 1.4, 0.45)), stoneTrimMat);
      chimney.position.set(h.w * 0.25, h.h + 1.35, -h.d * 0.15);
      grp.add(chimney);

      // Front/back windows
      const floors = Math.max(2, Math.floor(h.h / 2.2));
      for (let f = 0; f < floors; f++) {
        for (const wx of [-h.w * 0.26, h.w * 0.26]) {
          const wFront = new THREE.Mesh(winGeo, windowMat);
          wFront.position.set(wx, 1.4 + f * 1.9, h.d / 2 + 0.04);
          grp.add(wFront);

          const wBack = new THREE.Mesh(winGeo, windowMat);
          wBack.position.set(wx, 1.4 + f * 1.9, -h.d / 2 - 0.04);
          grp.add(wBack);
        }
      }

      grp.position.set(h.x, 0.08, h.z);
      scene.add(grp);
    });

    // Instanced trees around outer perimeter & canal parkway
    const treePositions: [number, number][] = [
      [-6.8, -5.2], [6.8, -5.2], [-6.8, 4.6], [6.8, 4.6],
      [-15.5, -12], [-9, -15.5], [0, -16], [9, -15.5], [15.5, -12],
      [-17, 2], [-17, 14], [17, 2], [17, 14], [-14, 17], [14, 17],
      [-21, -5], [21, -5], [-20, 9], [20, 9], [-2, 17], [2, 17],
      [-12, -16], [12, -16], [0, -21],
    ];
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 1.9, 8));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c422f, roughness: 0.92 }));
    const foliageGeo = trackGeo(new THREE.DodecahedronGeometry(1.15, 0));
    const foliageMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x457342, roughness: 0.85 }));

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treePositions.length);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    treePositions.forEach(([tx, tz], i) => {
      const s = 0.88 + ((i * 29) % 24) / 100;
      dummy.position.set(tx, 0.95 * s, tz);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 2.35 * s, tz);
      dummy.scale.set(s * 1.08, s * 0.95, s * 1.08);
      dummy.updateMatrix();
      foliageInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.3 + ((i % 5) - 2) * 0.015, 0.34, 0.32 + (i % 3) * 0.04);
      foliageInst.setColorAt(i, tint);
    });
    trunkInst.computeBoundingSphere();
    foliageInst.computeBoundingSphere();
    trunkInst.castShadow = !isSoftwareGl;
    foliageInst.castShadow = !isSoftwareGl;
    scene.add(trunkInst);
    scene.add(foliageInst);

    // Prominent Floating 3D European Union Flag Group reacting to heartbeat rhythm
    const flagGroup = new THREE.Group();
    const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 }));
    const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.18 }));

    const basePedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.9, 1.25, 0.7, 12)), stoneTrimMat);
    basePedestal.position.y = 0.42;
    basePedestal.castShadow = true;
    scene.add(basePedestal);

    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 8.6, 12)), poleMat);
    pole.position.y = 4.6;
    pole.castShadow = true;
    flagGroup.add(pole);

    const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 12, 12)), goldMat);
    finial.position.y = 8.95;
    flagGroup.add(finial);

    // Waving flag banner geometry
    const flagGeo = trackGeo(new THREE.PlaneGeometry(4.2, 2.8, 18, 10));
    flagGeo.translate(2.1, 0, 0);
    const flagMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: euFlagTex,
        side: THREE.DoubleSide,
        roughness: 0.52,
        metalness: 0.08,
        emissive: 0x001b55,
        emissiveIntensity: 0.28,
      })
    );
    const flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(0.08, 7.4, 0);
    flagMesh.castShadow = !isSoftwareGl;
    flagGroup.add(flagMesh);

    flagGroup.position.set(0, 0.8, -6.2);
    scene.add(flagGroup);

    // Subtle heartbeat glow halo ring around the pavilion roof
    const ringGeo = trackGeo(new THREE.TorusGeometry(6.6, 0.08, 8, 48));
    const ringMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffcc00,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.7,
      })
    );
    const pulseRing = new THREE.Mesh(ringGeo, ringMat);
    pulseRing.rotation.x = Math.PI / 2;
    pulseRing.position.set(0, 0.2, -0.5);
    scene.add(pulseRing);

    // Weather Particle System (Rain / Snow)
    const particleCount = 700;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const weatherGeo = trackGeo(new THREE.BufferGeometry());
    weatherGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const weatherMat = trackMat(
      new THREE.PointsMaterial({
        color: 0xdbeafe,
        size: 0.22,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
    weatherPoints.visible = false;
    scene.add(weatherPoints);

    // Save original flag vertices for wave animation
    const flagPosAttr = flagGeo.attributes.position as THREE.BufferAttribute;
    const origFlagZ = new Float32Array(flagPosAttr.count);
    for (let i = 0; i < flagPosAttr.count; i++) origFlagZ[i] = flagPosAttr.getZ(i);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const ecgHistory = new Array<number>(120).fill(0);
    let lastTime = performance.now();
    let elapsed = 0;
    let phase = 0;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // Smoothly interpolate lighting & atmosphere for active TimeOfDay
      const preset = TIME_PRESETS[timeRef.current];
      const dampAmt = 1 - Math.exp(-3.5 * dt);
      if (scene.background instanceof THREE.Color) {
        _targetColor.setHex(preset.bg);
        scene.background.lerp(_targetColor, dampAmt);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        _targetColor.setHex(preset.fog);
        scene.fog.color.lerp(_targetColor, dampAmt);
      }
      _targetColor.setHex(preset.sunColor);
      keyLight.color.lerp(_targetColor, dampAmt);
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, preset.sunInt, dampAmt);
      keyLight.position.lerp(_vec3.set(...preset.sunPos), dampAmt);
      _targetColor.setHex(preset.hemiSky);
      hemiLight.color.lerp(_targetColor, dampAmt);
      _targetColor.setHex(preset.hemiGround);
      hemiLight.groundColor.lerp(_targetColor, dampAmt);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, preset.hemiInt, dampAmt);
      windowMat.emissiveIntensity = THREE.MathUtils.lerp(windowMat.emissiveIntensity, preset.windowEmissive, dampAmt);

      // Heartbeat graph math driving the floating EU flag hover animation
      const bps = bpmRef.current / 60;
      phase += dt * bps;
      const beat = heartbeatValue(phase);
      ecgHistory.push(beat);
      ecgHistory.shift();

      flagGroup.position.y = 0.8 + Math.sin(elapsed * 1.4) * 0.25 + Math.max(0, beat) * 0.9;
      flagMesh.scale.setScalar(1 + Math.max(0, beat) * 0.055);
      pulseRing.scale.setScalar(1 + Math.max(0, beat) * 0.08);
      ringMat.emissiveIntensity = 0.45 + Math.max(0, beat) * 1.4;

      // Cloth wave on EU flag
      for (let i = 0; i < flagPosAttr.count; i++) {
        const x = flagPosAttr.getX(i);
        const y = flagPosAttr.getY(i);
        const waveAmp = 0.08 * x;
        const z = origFlagZ[i] + Math.sin(x * 1.9 - elapsed * 4.5 + y * 0.4) * waveAmp;
        flagPosAttr.setZ(i, z);
      }
      flagPosAttr.needsUpdate = true;

      // Weather particles
      const wMode = weatherRef.current;
      if (wMode === 'clear') {
        weatherPoints.visible = false;
      } else {
        weatherPoints.visible = true;
        const isRain = wMode === 'rain';
        weatherMat.color.setHex(isRain ? 0x93c5fd : 0xf8fafc);
        weatherMat.size = isRain ? 0.16 : 0.28;
        const arr = weatherGeo.attributes.position.array as Float32Array;
        const fallSpeed = isRain ? 18 : 3.2;
        for (let i = 0; i < particleCount; i++) {
          let py = arr[i * 3 + 1] - fallSpeed * dt;
          if (!isRain) {
            arr[i * 3] += Math.sin(elapsed * 1.2 + i) * dt * 0.8;
          }
          if (py < 0) py = 24;
          arr[i * 3 + 1] = py;
        }
        weatherGeo.attributes.position.needsUpdate = true;
      }

      // Draw inline heartbeat graph HUD
      const ecgCanvas = ecgCanvasRef.current;
      if (ecgCanvas) {
        const ectx = ecgCanvas.getContext('2d');
        if (ectx) {
          ectx.clearRect(0, 0, ecgCanvas.width, ecgCanvas.height);
          ectx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
          ectx.lineWidth = 2;
          ectx.beginPath();
          for (let i = 0; i < ecgHistory.length; i++) {
            const x = (i / (ecgHistory.length - 1)) * ecgCanvas.width;
            const y = ecgCanvas.height * 0.62 - ecgHistory[i] * (ecgCanvas.height * 0.42);
            if (i === 0) ectx.moveTo(x, y);
            else ectx.lineTo(x, y);
          }
          ectx.stroke();
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      cobbleTex.dispose();
      euFlagTex.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <p className="text-xs font-medium text-sky-400">Interactive Visual Intelligence · Three.js</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
          MetaXRStudio — 3D European Town Map
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Refined interactive 3D civic town map featuring a floating European Union flag synchronized to the dynamical heartbeat graph, procedural Web Audio API rendition of <em>Ode to Joy</em>, orbit/zoom/pan navigation, dynamic time-of-day lighting, and particle weather.
        </p>
      </div>

      {/* Full-width unobstructed 3D viewport */}
      <div className="relative w-full h-[560px] rounded-lg overflow-hidden border border-slate-800 bg-[#0B0F17]">
        {webglError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-300">
            <p className="text-sm font-medium">{webglError}</p>
            <p className="text-xs text-slate-500 mt-1">Try enabling hardware acceleration in your browser.</p>
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-full" />
        )}

        {/* Minimal Top-Left Heartbeat Graph Readout (solid rgba, zero backdrop-blur over WebGL) */}
        <div
          className="absolute top-4 left-4 z-10 rounded-md border border-slate-700/80 px-3 py-2 pointer-events-none"
          style={{ backgroundColor: 'rgba(11, 15, 23, 0.88)' }}
        >
          <div className="flex items-center justify-between gap-4 text-[11px] text-slate-300 mb-1">
            <span>EU Flag Pulse Rhythm</span>
            <span className="font-mono tabular-nums text-amber-300">{bpm} BPM</span>
          </div>
          <canvas ref={ecgCanvasRef} width={160} height={36} className="block" />
        </div>

        {/* Collapsible Unified Bottom Control Dock */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 max-w-[95%] flex flex-col items-center">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1.5 inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-slate-200 rounded-t-md border border-slate-700"
            style={{ backgroundColor: 'rgba(11, 15, 23, 0.92)' }}
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? 'Hide Controls' : 'Show Controls'}
          </button>

          {dockOpen && (
            <div
              className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-lg border border-slate-700"
              style={{ backgroundColor: 'rgba(11, 15, 23, 0.92)' }}
            >
              {/* Time of Day */}
              <div className="flex items-center gap-1">
                {([
                  { id: 'dawn', label: 'Dawn', icon: Sunrise },
                  { id: 'day', label: 'Day', icon: Sun },
                  { id: 'sunset', label: 'Sunset', icon: Sunset },
                  { id: 'night', label: 'Night', icon: Moon },
                ] as const).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setTimeOfDay(id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      timeOfDay === id ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="h-5 w-px bg-slate-700 hidden sm:block" />

              {/* Weather */}
              <div className="flex items-center gap-1">
                {([
                  { id: 'clear', label: 'Clear', icon: CloudOff },
                  { id: 'rain', label: 'Rain', icon: CloudRain },
                  { id: 'snow', label: 'Snow', icon: CloudSnow },
                ] as const).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setWeather(id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      weather === id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="h-5 w-px bg-slate-700 hidden sm:block" />

              {/* BPM slider */}
              <label className="flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
                <span>Pulse</span>
                <input
                  type="range"
                  min={48}
                  max={132}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="w-20 accent-amber-400"
                />
                <span className="font-mono tabular-nums w-8 text-right">{bpm}</span>
              </label>

              <div className="h-5 w-px bg-slate-700 hidden sm:block" />

              {/* EU Anthem audio toggle */}
              <button
                onClick={() => setAnthemPlaying((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  anthemPlaying
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-slate-700 text-slate-200 hover:border-sky-400'
                }`}
              >
                {anthemPlaying ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {anthemPlaying ? 'Pause Anthem' : 'Play EU Anthem'}
              </button>

              <button
                onClick={() => resetCamRef.current?.()}
                aria-label="Reset camera view"
                className="p-1.5 text-slate-300 hover:text-white rounded border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Controls: drag to orbit · right-drag (or Shift+drag) to pan · scroll wheel to zoom. Procedural Web Audio synthesis plays Beethoven’s <em>Ode to Joy</em> locally with zero external audio files.
      </p>

      {/* Nvidia Omniverse Bridge */}
      <OmniverseBridge timeOfDay={timeOfDay} weather={weather} bpm={bpm} flagElevation={0.9} />
    </div>
  );
};
