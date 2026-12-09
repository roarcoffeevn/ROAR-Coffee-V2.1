import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export type ShowcaseModelType = 'bag' | 'gift_box';
export type ShowcaseFinishKey = 'emerald' | 'obsidian' | 'kraft' | 'gold';

export interface Product3DShowcaseProps {
  isOpen?: boolean;
  onClose?: () => void;
  embedded?: boolean;
  initialModel?: ShowcaseModelType;
  initialFinish?: ShowcaseFinishKey;
  allowModelSwitch?: boolean;
  productName?: string;
  productSubtitle?: string;
  sku?: string;
  origin?: string;
  roastProfile?: string;
  weightLabel?: string;
}

const FINISH_PALETTES: Record<
  ShowcaseFinishKey,
  {
    labelVi: string;
    labelEn: string;
    swatch: string;
    bodyHex: number;
    accentHex: number;
    labelBg: string;
    labelFg: string;
    labelAccent: string;
    roughness: number;
    metalness: number;
  }
> = {
  emerald: {
    labelVi: 'Lục Bảo ROAR',
    labelEn: 'ROAR Emerald',
    swatch: '#0D4A37',
    bodyHex: 0x0d4a37,
    accentHex: 0xc9a96e,
    labelBg: '#F6F1E7',
    labelFg: '#14201B',
    labelAccent: '#005B45',
    roughness: 0.58,
    metalness: 0.08,
  },
  obsidian: {
    labelVi: 'Đen Nhám Reserve',
    labelEn: 'Obsidian Matte',
    swatch: '#1A1E1D',
    bodyHex: 0x1a1e1d,
    accentHex: 0xd4b16a,
    labelBg: '#121615',
    labelFg: '#F4EFE6',
    labelAccent: '#D4B16A',
    roughness: 0.44,
    metalness: 0.16,
  },
  kraft: {
    labelVi: 'Kraft Mộc Cao Nguyên',
    labelEn: 'Artisan Kraft',
    swatch: '#9B7B56',
    bodyHex: 0x9b7b56,
    accentHex: 0x193d2e,
    labelBg: '#F9F5EC',
    labelFg: '#241C14',
    labelAccent: '#005B45',
    roughness: 0.82,
    metalness: 0.02,
  },
  gold: {
    labelVi: 'Hoàng Kim Gift',
    labelEn: 'Imperial Gold',
    swatch: '#B9934C',
    bodyHex: 0xb9934c,
    accentHex: 0x10382a,
    labelBg: '#102820',
    labelFg: '#F7EFE0',
    labelAccent: '#E1C07B',
    roughness: 0.3,
    metalness: 0.72,
  },
};

type CameraPresetKey = 'front' | 'hero45' | 'detail' | 'back';

const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  front: { pos: [0, 1.55, 4.4], target: [0, 1.35, 0] },
  hero45: { pos: [2.7, 2.05, 3.5], target: [0, 1.3, 0] },
  detail: { pos: [0.45, 2.0, 2.25], target: [0, 1.85, 0.35] },
  back: { pos: [0, 1.55, -4.4], target: [0, 1.35, 0] },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createFrontLabelTexture(
  palette: (typeof FINISH_PALETTES)[ShowcaseFinishKey],
  info: { name: string; subtitle: string; sku: string; origin: string; roast: string; weight: string },
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.labelBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle editorial double frame
  ctx.strokeStyle = palette.labelAccent;
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, canvas.width - 92, canvas.height - 92);
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.45;
  ctx.strokeRect(62, 62, canvas.width - 124, canvas.height - 124);
  ctx.globalAlpha = 1;

  // Brand header
  ctx.fillStyle = palette.labelAccent;
  ctx.font = '600 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROAR COFFEE® · VIETNAM', canvas.width / 2, 148);

  ctx.fillStyle = palette.labelFg;
  ctx.globalAlpha = 0.65;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('HIGHLAND PURE DRUM ROAST', canvas.width / 2, 188);
  ctx.globalAlpha = 1;

  // Hairline divider
  ctx.strokeStyle = palette.labelAccent;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.moveTo(210, 232);
  ctx.lineTo(canvas.width - 210, 232);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Product Name (wrapped cleanly)
  ctx.fillStyle = palette.labelFg;
  ctx.font = '600 64px Georgia, serif';
  const words = info.name.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 760 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const startY = 390 - (Math.min(lines.length, 3) - 1) * 32;
  lines.slice(0, 3).forEach((ln, idx) => {
    ctx.fillText(ln, canvas.width / 2, startY + idx * 78);
  });

  // Subtitle
  ctx.fillStyle = palette.labelFg;
  ctx.globalAlpha = 0.72;
  ctx.font = '400 28px system-ui, sans-serif';
  const subTrimmed = info.subtitle.length > 52 ? `${info.subtitle.slice(0, 51)}…` : info.subtitle;
  ctx.fillText(subTrimmed, canvas.width / 2, 625);
  ctx.globalAlpha = 1;

  // Minimalist diamond crest ornament
  ctx.strokeStyle = palette.labelAccent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, 690);
  ctx.lineTo(canvas.width / 2 + 26, 716);
  ctx.lineTo(canvas.width / 2, 742);
  ctx.lineTo(canvas.width / 2 - 26, 716);
  ctx.closePath();
  ctx.stroke();

  // Origin & Roast specs block
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.labelAccent;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('ORIGIN', 130, 845);
  ctx.fillText('ROAST PROFILE', 130, 945);
  ctx.fillText('LOT / SKU', 130, 1045);

  ctx.fillStyle = palette.labelFg;
  ctx.font = '500 28px Georgia, serif';
  ctx.fillText(info.origin.slice(0, 36), 130, 884);
  ctx.fillText(info.roast.slice(0, 36), 130, 984);
  ctx.font = '600 24px monospace';
  ctx.fillText(info.sku, 130, 1084);

  // Bottom Net Weight
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.labelAccent;
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText(info.weight, canvas.width - 120, 1175);

  ctx.textAlign = 'left';
  ctx.fillStyle = palette.labelFg;
  ctx.globalAlpha = 0.65;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('100% RANG MỘC · COA VERIFIED', 120, 1172);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createBackSpecTexture(
  palette: (typeof FINISH_PALETTES)[ShowcaseFinishKey],
  sku: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 960;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.labelBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = palette.labelAccent;
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  ctx.fillStyle = palette.labelAccent;
  ctx.textAlign = 'center';
  ctx.font = '600 26px Georgia, serif';
  ctx.fillText('FROM HIGHLAND FARM TO YOUR CUP', canvas.width / 2, 128);

  ctx.fillStyle = palette.labelFg;
  ctx.textAlign = 'left';
  ctx.font = '400 24px system-ui, sans-serif';
  const rows = [
    '• 100% Cà phê chín tuyển chọn Tây Nguyên',
    '• Không tẩm ướp hương liệu hay phụ gia',
    '• Van thoát khí 1 chiều bảo toàn hương rang mới',
    '• Độ ẩm kiểm soát ≤ 12.5% chuẩn COA',
    '• Phù hợp Phin Việt, Espresso & Pour-Over',
  ];
  rows.forEach((r, i) => {
    ctx.fillText(r, 86, 240 + i * 74);
  });

  ctx.strokeStyle = palette.labelAccent;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.moveTo(86, 650);
  ctx.lineTo(canvas.width - 86, 650);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = palette.labelFg;
  ctx.font = '600 22px monospace';
  ctx.fillText(`SKU: ${sku}`, 86, 725);
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText('WWW.ROARCOFFEE.VN · HOTLINE 0904 313 192', 86, 785);

  // Decorative barcode stripes
  ctx.fillStyle = palette.labelFg;
  for (let i = 0; i < 42; i++) {
    const w = i % 3 === 0 ? 6 : 3;
    ctx.fillRect(86 + i * 11, 825, w, 62);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  grad.addColorStop(0, 'rgba(0,0,0,0.45)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function buildRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

export function Product3DShowcaseModal({
  isOpen = true,
  onClose,
  embedded = false,
  initialModel = 'bag',
  initialFinish = 'emerald',
  allowModelSwitch = true,
  productName = 'ROAR Espresso Gold',
  productSubtitle = 'Cau Dat Arabica & S18 Robusta Signature Blend',
  sku = 'ROAR-ESP-GOLD',
  origin = 'Cầu Đất 1.500m · Đắk Lắk',
  roastProfile = 'Medium · Smooth Crema',
  weightLabel = '250g / 500g',
}: Product3DShowcaseProps) {
  const { lang, t } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [modelType, setModelType] = useState<ShowcaseModelType>(initialModel);
  const [finishKey, setFinishKey] = useState<ShowcaseFinishKey>(initialFinish);
  const [boxOpenPct, setBoxOpenPct] = useState<number>(35);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('hero45');
  const [hudOpen, setHudOpen] = useState<boolean>(true);

  const stateRef = useRef({
    modelType: initialModel,
    finishKey: initialFinish as ShowcaseFinishKey,
    boxOpenPct: 35,
    cameraTargetPreset: 'hero45' as CameraPresetKey | null,
    rebuildMaterials: null as null | (() => void),
    requestRender: null as null | (() => void),
  });

  useEffect(() => {
    setModelType(initialModel);
  }, [initialModel]);

  useEffect(() => {
    setFinishKey(initialFinish);
  }, [initialFinish]);

  useEffect(() => {
    stateRef.current.modelType = modelType;
    stateRef.current.finishKey = finishKey;
    stateRef.current.boxOpenPct = boxOpenPct;
    stateRef.current.rebuildMaterials?.();
    stateRef.current.requestRender?.();
  }, [modelType, finishKey, boxOpenPct]);

  useEffect(() => {
    stateRef.current.cameraTargetPreset = cameraPreset;
    stateRef.current.requestRender?.();
  }, [cameraPreset]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') setHudOpen((v) => !v);
      if (e.key === 'Escape' && !embedded && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [embedded, onClose]);

  useEffect(() => {
    if (!isOpen && !embedded) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(360, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4efe6);
    scene.fog = new THREE.FogExp2(0xf4efe6, 0.045);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(2.7, 2.05, 3.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xf6f9ff, 0xd9cbb8, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.9);
    keyLight.position.set(4.2, 6.2, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -3.2;
      keyLight.shadow.camera.right = 3.2;
      keyLight.shadow.camera.top = 3.6;
      keyLight.shadow.camera.bottom = -2.0;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd8efe6, 0.9);
    rimLight.position.set(-4.0, 3.2, -3.5);
    scene.add(rimLight);

    // Subtle studio pedestal & contact shadow
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    const floorPlane = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      new THREE.MeshStandardMaterial({ color: 0xf1ebe0, roughness: 0.92, metalness: 0.0 })
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -0.015;
    floorPlane.receiveShadow = !isSoftwareGl;
    scene.add(floorPlane);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Shared mutable materials updated when finish changes
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: FINISH_PALETTES.emerald.bodyHex,
      roughness: FINISH_PALETTES.emerald.roughness,
      metalness: FINISH_PALETTES.emerald.metalness,
      clearcoat: 0.14,
      clearcoatRoughness: 0.45,
    });

    const gussetMat = new THREE.MeshStandardMaterial({
      color: FINISH_PALETTES.emerald.bodyHex,
      roughness: 0.78,
      metalness: 0.05,
    });

    const metalAccentMat = new THREE.MeshPhysicalMaterial({
      color: FINISH_PALETTES.emerald.accentHex,
      roughness: 0.22,
      metalness: 0.92,
      anisotropy: 0.65,
    });

    const valveDarkMat = new THREE.MeshStandardMaterial({
      color: 0x161a19,
      roughness: 0.45,
      metalness: 0.3,
    });

    const velvetMat = new THREE.MeshPhysicalMaterial({
      color: 0x13261f,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.65,
      sheenRoughness: 0.55,
    });

    const frontLabelMat = new THREE.MeshStandardMaterial({
      roughness: 0.55,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const backLabelMat = new THREE.MeshStandardMaterial({
      roughness: 0.6,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    let activeFrontTex: THREE.CanvasTexture | null = null;
    let activeBackTex: THREE.CanvasTexture | null = null;

    // 1) COMPOSITE 9-PART COFFEE BAG GROUP (grounded bottom-center at y=0)
    const bagGroup = new THREE.Group();

    const pouchShape = buildRoundedRectShape(1.48, 2.24, 0.14);
    const pouchGeo = new THREE.ExtrudeGeometry(pouchShape, {
      depth: 0.58,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.06,
      bevelThickness: 0.08,
    });
    pouchGeo.center();
    const pouchMesh = new THREE.Mesh(pouchGeo, bodyMat);
    pouchMesh.position.y = 1.18;
    pouchMesh.castShadow = !isSoftwareGl;
    bagGroup.add(pouchMesh);

    // Side gusset fold accents (left & right)
    const gussetGeo = new THREE.BoxGeometry(0.06, 2.1, 0.34);
    const leftGusset = new THREE.Mesh(gussetGeo, gussetMat);
    leftGusset.position.set(-0.78, 1.18, 0);
    const rightGusset = new THREE.Mesh(gussetGeo, gussetMat);
    rightGusset.position.set(0.78, 1.18, 0);
    bagGroup.add(leftGusset, rightGusset);

    // Top heat-seal crimp header bar
    const topCrimp = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.11), bodyMat);
    topCrimp.position.set(0, 2.42, 0);
    topCrimp.castShadow = !isSoftwareGl;
    bagGroup.add(topCrimp);

    // Metallic brushed-gold resealable zipper track
    const zipTrack = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.045, 0.14), metalAccentMat);
    zipTrack.position.set(0, 2.28, 0);
    bagGroup.add(zipTrack);

    // Bottom standing seam foot
    const bottomSeam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.62), gussetMat);
    bottomSeam.position.set(0, 0.03, 0);
    bagGroup.add(bottomSeam);

    // One-way degassing valve assembly (ring + recessed core) on upper front
    const valveGroup = new THREE.Group();
    const valveRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 14, 28), metalAccentMat);
    const valveCore = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.025, 24), valveDarkMat);
    valveCore.rotation.x = Math.PI / 2;
    valveGroup.add(valveRing, valveCore);
    valveGroup.position.set(0, 2.02, 0.378);
    bagGroup.add(valveGroup);

    // Front embossed label plate
    const frontLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.48), frontLabelMat);
    frontLabel.position.set(0, 1.08, 0.374);
    bagGroup.add(frontLabel);

    // Back specification label plate
    const backLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.38), backLabelMat);
    backLabel.rotation.y = Math.PI;
    backLabel.position.set(0, 1.12, -0.374);
    bagGroup.add(backLabel);

    scene.add(bagGroup);

    // 2) COMPOSITE 9-PART LUXURY GIFT BOX GROUP (grounded bottom-center at y=0)
    const giftBoxGroup = new THREE.Group();

    const boxBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.56, 1.7), bodyMat);
    boxBase.position.y = 0.28;
    boxBase.castShadow = !isSoftwareGl;
    giftBoxGroup.add(boxBase);

    const innerTray = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 1.54), velvetMat);
    innerTray.position.y = 0.51;
    giftBoxGroup.add(innerTray);

    // Gold base trim band
    const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.04, 1.73), metalAccentMat);
    baseTrim.position.y = 0.07;
    giftBoxGroup.add(baseTrim);

    // 2 sculpted reserve coffee canisters nestled inside
    const tinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.42, 32);
    const tinCapGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.06, 32);
    const tin1 = new THREE.Mesh(tinGeo, bodyMat);
    tin1.position.set(-0.48, 0.72, 0);
    const tin1Cap = new THREE.Mesh(tinCapGeo, metalAccentMat);
    tin1Cap.position.set(-0.48, 0.94, 0);

    const tin2 = new THREE.Mesh(tinGeo, valveDarkMat);
    tin2.position.set(0.48, 0.72, 0);
    const tin2Cap = new THREE.Mesh(tinCapGeo, metalAccentMat);
    tin2Cap.position.set(0.48, 0.94, 0);
    giftBoxGroup.add(tin1, tin1Cap, tin2, tin2Cap);

    // Hinged magnetic lid pivoting from rear edge z = -0.85, y = 0.56
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.56, -0.85);

    const lidTop = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.14, 1.74), bodyMat);
    lidTop.position.set(0, 0.07, 0.85);
    lidTop.castShadow = !isSoftwareGl;
    lidPivot.add(lidTop);

    const lidRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.152, 1.76), metalAccentMat);
    lidRibbon.position.set(0, 0.07, 0.85);
    lidPivot.add(lidRibbon);

    // Lid top embossed nameplate
    const lidPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.15), frontLabelMat);
    lidPlate.rotation.x = -Math.PI / 2;
    lidPlate.position.set(0, 0.146, 0.85);
    lidPivot.add(lidPlate);

    // Front wax seal clasp medallion
    const claspSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.04, 24), metalAccentMat);
    claspSeal.rotation.x = Math.PI / 2;
    claspSeal.position.set(0, 0.02, 1.73);
    lidPivot.add(claspSeal);

    giftBoxGroup.add(lidPivot);
    giftBoxGroup.visible = false;
    scene.add(giftBoxGroup);

    const applyFinishAndModel = () => {
      const palette = FINISH_PALETTES[stateRef.current.finishKey];
      bodyMat.color.setHex(palette.bodyHex);
      bodyMat.roughness = palette.roughness;
      bodyMat.metalness = palette.metalness;
      gussetMat.color.setHex(palette.bodyHex);
      metalAccentMat.color.setHex(palette.accentHex);

      activeFrontTex?.dispose();
      activeBackTex?.dispose();
      activeFrontTex = createFrontLabelTexture(
        palette,
        {
          name: productName,
          subtitle: productSubtitle,
          sku,
          origin,
          roast: roastProfile,
          weight: weightLabel,
        },
        maxAniso
      );
      activeBackTex = createBackSpecTexture(palette, sku, maxAniso);
      frontLabelMat.map = activeFrontTex;
      frontLabelMat.needsUpdate = true;
      backLabelMat.map = activeBackTex;
      backLabelMat.needsUpdate = true;

      bagGroup.visible = stateRef.current.modelType === 'bag';
      giftBoxGroup.visible = stateRef.current.modelType === 'gift_box';
    };

    applyFinishAndModel();
    stateRef.current.rebuildMaterials = applyFinishAndModel;

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 1.9;
    controls.maxDistance = 7.2;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 1.3, 0);

    controls.addEventListener('start', () => {
      stateRef.current.cameraTargetPreset = null;
    });

    // Pre-allocated helpers (zero per-frame GC)
    const _targetPos = new THREE.Vector3();
    const _targetLook = new THREE.Vector3();
    let currentLidAngle = 0;

    // On-demand coalesced rendering + software GL fence sync
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTs = performance.now();

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (status === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // fallback below
      }
      frameId = window.setTimeout(cb, 80);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;

        let needsMoreFrames = false;

        // Smooth gift box lid open/close damping
        const targetLidAngle = -(stateRef.current.boxOpenPct / 100) * 1.45;
        if (Math.abs(currentLidAngle - targetLidAngle) > 0.002) {
          currentLidAngle = isSoftwareGl
            ? targetLidAngle
            : THREE.MathUtils.damp(currentLidAngle, targetLidAngle, 8, dt);
          lidPivot.rotation.x = currentLidAngle;
          needsMoreFrames = !isSoftwareGl;
        } else {
          lidPivot.rotation.x = targetLidAngle;
        }

        // Smooth camera preset damping
        const presetKey = stateRef.current.cameraTargetPreset;
        if (presetKey) {
          const p = CAMERA_PRESETS[presetKey];
          _targetPos.set(p.pos[0], p.pos[1], p.pos[2]);
          _targetLook.set(p.target[0], p.target[1], p.target[2]);
          if (isSoftwareGl) {
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
            stateRef.current.cameraTargetPreset = null;
          } else {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7, dt);
            if (
              camera.position.distanceTo(_targetPos) < 0.015 &&
              controls.target.distanceTo(_targetLook) < 0.015
            ) {
              stateRef.current.cameraTargetPreset = null;
            } else {
              needsMoreFrames = true;
            }
          }
        }

        const dampingActive = controls.update();
        if (dampingActive && !isSoftwareGl) needsMoreFrames = true;

        renderer.render(scene, camera);

        const done = () => {
          if (disposed) return;
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    stateRef.current.requestRender = requestRender;
    controls.addEventListener('change', requestRender);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    const handleResize = () => {
      if (!mountRef.current || disposed) return;
      const w = Math.max(320, mountRef.current.clientWidth);
      const h = Math.max(360, mountRef.current.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      activeFrontTex?.dispose();
      activeBackTex?.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [isOpen, embedded, productName, productSubtitle, sku, origin, roastProfile, weightLabel]);

  if (!isOpen && !embedded) return null;

  const viewportContent = (
    <div
      className={`relative w-full ${
        embedded ? 'h-[78vh] min-h-[540px] rounded-2xl border border-[#E5DFD5] dark:border-[#1E2E27]' : 'h-[86vh] max-h-[820px] rounded-2xl border border-[#E5DFD5] dark:border-[#24382F]'
      } overflow-hidden bg-[#F4EFE6]`}
    >
      {/* Isolated WebGL canvas container (zero sibling HUD inside) */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Title Overlay (solid surface, zero backdrop-blur) */}
      <div className="pointer-events-none absolute top-4 left-4 right-14 flex items-start justify-between">
        <div className="pointer-events-auto px-4 py-2.5 rounded-xl bg-[#FAF8F4]/95 border border-[#DDD5C7] text-[#14201B]">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[#005B45] font-semibold">
            ROAR 3D PACKAGING STUDIO · 360°
          </div>
          <div className="font-serif text-base sm:text-lg leading-tight mt-0.5">{productName}</div>
        </div>
      </div>

      {/* Close button when modal */}
      {!embedded && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close 3D studio"
          className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#FAF8F4]/95 border border-[#DDD5C7] text-[#14201B] hover:bg-white flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Unified Collapsible Bottom Control Dock (solid surface, zero backdrop-blur) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[min(920px,94%)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setHudOpen((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#14201B] text-[#F4EFE6] text-[11px] font-medium tracking-wide"
        >
          {hudOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {hudOpen ? t('Thu gọn điều khiển (H)', 'Hide Controls (H)') : t('Hiện điều khiển 3D (H)', 'Show 3D Controls (H)')}
        </button>

        {hudOpen && (
          <div className="w-full rounded-2xl bg-[#14201B]/96 text-[#F4EFE6] border border-white/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Model Toggle (only shown when allowModelSwitch is enabled) */}
            {allowModelSwitch && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setModelType('bag')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    modelType === 'bag'
                      ? 'bg-[#C9A96E] text-[#14201B]'
                      : 'bg-white/10 text-[#E6E0D5] hover:bg-white/15'
                  }`}
                >
                  {t('Túi Rang Mộc', 'Coffee Pouch')}
                </button>
                <button
                  type="button"
                  onClick={() => setModelType('gift_box')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    modelType === 'gift_box'
                      ? 'bg-[#C9A96E] text-[#14201B]'
                      : 'bg-white/10 text-[#E6E0D5] hover:bg-white/15'
                  }`}
                >
                  {t('Hộp Quà 3D', 'Luxury Gift Box')}
                </button>
              </div>
            )}

            {/* Finish Swatches */}
            <div className="flex items-center gap-2">
              {(Object.keys(FINISH_PALETTES) as ShowcaseFinishKey[]).map((key) => {
                const pal = FINISH_PALETTES[key];
                const active = finishKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={lang === 'en' ? pal.labelEn : pal.labelVi}
                    onClick={() => setFinishKey(key)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      active ? 'border-[#E6C98B] scale-110' : 'border-white/30'
                    }`}
                    style={{ backgroundColor: pal.swatch }}
                  />
                );
              })}
            </div>

            {/* Lid Open Slider for Gift Box */}
            {modelType === 'gift_box' && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#C8D0CC]">{t('Mở nắp', 'Open lid')}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={boxOpenPct}
                  onChange={(e) => setBoxOpenPct(Number(e.target.value))}
                  className="w-24 accent-[#C9A96E] cursor-pointer"
                />
              </div>
            )}

            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              {[
                { key: 'front' as CameraPresetKey, vi: 'Trước', en: 'Front' },
                { key: 'hero45' as CameraPresetKey, vi: '45°', en: '45°' },
                { key: 'detail' as CameraPresetKey, vi: 'Chi tiết', en: 'Detail' },
                { key: 'back' as CameraPresetKey, vi: 'Sau', en: 'Back' },
              ].map((cam) => (
                <button
                  key={cam.key}
                  type="button"
                  onClick={() => setCameraPreset(cam.key)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    cameraPreset === cam.key
                      ? 'bg-white text-[#14201B]'
                      : 'bg-white/10 text-[#E6E0D5] hover:bg-white/15'
                  }`}
                >
                  {lang === 'en' ? cam.en : cam.vi}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCameraPreset('hero45')}
                title={t('Đặt lại góc nhìn', 'Reset camera')}
                className="p-1.5 rounded-lg bg-white/10 text-[#E6E0D5] hover:bg-white/15"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) return viewportContent;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl">{viewportContent}</div>
    </div>
  );
}
