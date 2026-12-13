import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface NetworkingGlobe3DProps {
  className?: string;
}

interface HubCoord {
  lat: number;
  lon: number;
  name: string;
}

const GLOBAL_TECH_HUBS: HubCoord[] = [
  { lat: 37.77, lon: -122.42, name: 'San Francisco' },
  { lat: 40.71, lon: -74.01, name: 'New York' },
  { lat: 47.61, lon: -122.33, name: 'Seattle' },
  { lat: 30.27, lon: -97.74, name: 'Austin' },
  { lat: 43.65, lon: -79.38, name: 'Toronto' },
  { lat: 51.51, lon: -0.13, name: 'London' },
  { lat: 52.52, lon: 13.4, name: 'Berlin' },
  { lat: 47.37, lon: 8.54, name: 'Zurich' },
  { lat: 48.86, lon: 2.35, name: 'Paris' },
  { lat: 12.97, lon: 77.59, name: 'Bengaluru' },
  { lat: 17.39, lon: 78.49, name: 'Hyderabad' },
  { lat: 19.08, lon: 72.88, name: 'Mumbai' },
  { lat: 28.61, lon: 77.21, name: 'New Delhi' },
  { lat: 13.08, lon: 80.27, name: 'Chennai' },
  { lat: 18.52, lon: 73.86, name: 'Pune' },
  { lat: 25.2, lon: 55.27, name: 'Dubai' },
  { lat: 1.35, lon: 103.82, name: 'Singapore' },
  { lat: 35.68, lon: 139.69, name: 'Tokyo' },
  { lat: 37.57, lon: 126.98, name: 'Seoul' },
  { lat: -33.87, lon: 151.21, name: 'Sydney' },
  { lat: -23.55, lon: -46.63, name: 'Sao Paulo' },
  { lat: 32.09, lon: 34.78, name: 'Tel Aviv' },
  { lat: 52.37, lon: 4.9, name: 'Amsterdam' },
  { lat: 59.33, lon: 18.07, name: 'Stockholm' },
];

const NETWORK_ROUTES: Array<[number, number]> = [
  [9, 0],   // Bengaluru -> San Francisco
  [9, 5],   // Bengaluru -> London
  [9, 16],  // Bengaluru -> Singapore
  [10, 1],  // Hyderabad -> New York
  [10, 15], // Hyderabad -> Dubai
  [11, 6],  // Mumbai -> Berlin
  [12, 17], // Delhi -> Tokyo
  [0, 1],   // SF -> NY
  [1, 5],   // NY -> London
  [5, 7],   // London -> Zurich
  [6, 23],  // Berlin -> Stockholm
  [16, 17], // Singapore -> Tokyo
  [16, 19], // Singapore -> Sydney
  [17, 18], // Tokyo -> Seoul
  [0, 2],   // SF -> Seattle
  [1, 4],   // NY -> Toronto
  [15, 21], // Dubai -> Tel Aviv
  [13, 16], // Chennai -> Singapore
  [14, 22], // Pune -> Amsterdam
  [3, 20],  // Austin -> Sao Paulo
];

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _dummy = new THREE.Object3D();
const _packetPos = new THREE.Vector3();
const _echoPos = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _ringUpVec = new THREE.Vector3(0, 0, 1);
const _quat = new THREE.Quaternion();
const _dirVec = new THREE.Vector3();

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

function createTechnicalGlobeTextures(): {
  albedoTex: THREE.CanvasTexture;
  emissiveTex: THREE.CanvasTexture;
} {
  const width = 2048;
  const height = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = width;
  emissiveCanvas.height = height;
  const eCtx = emissiveCanvas.getContext('2d');

  if (aCtx && eCtx) {
    // Deep tactical carbon-navy oceanic base
    const oceanGrad = aCtx.createLinearGradient(0, 0, 0, height);
    oceanGrad.addColorStop(0, '#020611');
    oceanGrad.addColorStop(0.5, '#06152B');
    oceanGrad.addColorStop(1, '#020611');
    aCtx.fillStyle = oceanGrad;
    aCtx.fillRect(0, 0, width, height);

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, width, height);

    // Fine 15-degree coordinate graticule + major 45-degree telemetry meridians
    for (let i = 0; i <= 24; i++) {
      const x = (i / 24) * width;
      const isMajor = i % 3 === 0;
      aCtx.strokeStyle = isMajor
        ? 'rgba(56, 189, 248, 0.22)'
        : 'rgba(56, 189, 248, 0.08)';
      aCtx.lineWidth = isMajor ? 1.5 : 0.8;
      aCtx.beginPath();
      aCtx.moveTo(x, 0);
      aCtx.lineTo(x, height);
      aCtx.stroke();

      if (isMajor) {
        eCtx.strokeStyle = 'rgba(14, 165, 233, 0.16)';
        eCtx.lineWidth = 1;
        eCtx.beginPath();
        eCtx.moveTo(x, 0);
        eCtx.lineTo(x, height);
        eCtx.stroke();
      }
    }

    for (let j = 0; j <= 12; j++) {
      const y = (j / 12) * height;
      const isEquator = j === 6;
      const isTropic = j === 4 || j === 8;
      aCtx.strokeStyle = isEquator
        ? 'rgba(230, 195, 92, 0.34)'
        : isTropic
          ? 'rgba(56, 189, 248, 0.2)'
          : 'rgba(56, 189, 248, 0.08)';
      aCtx.lineWidth = isEquator ? 2 : 0.9;
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.lineTo(width, y);
      aCtx.stroke();
    }

    // Equator degree graduation ticks
    aCtx.strokeStyle = 'rgba(230, 195, 92, 0.5)';
    for (let x = 0; x < width; x += 16) {
      const tickH = x % 64 === 0 ? 11 : 5;
      aCtx.lineWidth = x % 64 === 0 ? 1.5 : 1;
      aCtx.beginPath();
      aCtx.moveTo(x, 512 - tickH);
      aCtx.lineTo(x, 512 + tickH);
      aCtx.stroke();
    }

    // High-density technical dot-matrix & hex-grid landmass clusters
    const continentBlocks: Array<[number, number, number, number]> = [
      [410, 290, 175, 115], // North America
      [485, 385, 75, 65],   // Central America
      [605, 650, 108, 165], // South America
      [1035, 275, 130, 88], // Europe
      [1075, 555, 132, 168],// Africa
      [1355, 310, 240, 135],// Eurasia / Central Asia
      [1425, 430, 95, 82],  // India / South Asia
      [1585, 360, 115, 95], // East Asia / Japan
      [1645, 705, 118, 84], // Australia
    ];

    const stepX = 12;
    const stepY = 11;
    for (const [cx, cy, rx, ry] of continentBlocks) {
      for (let gx = cx - rx; gx <= cx + rx; gx += stepX) {
        const colIdx = Math.round(gx / stepX);
        const yOffset = colIdx % 2 === 0 ? 0 : stepY * 0.5;
        for (let gy = cy - ry; gy <= cy + ry; gy += stepY) {
          const py = gy + yOffset;
          const dx = (gx - cx) / rx;
          const dy = (py - cy) / ry;
          const dist = dx * dx + dy * dy;
          const coastNoise =
            Math.sin(gx * 0.036 + py * 0.022) * 0.21 +
            Math.cos(gx * 0.019 - py * 0.031) * 0.16 +
            Math.sin(gx * 0.08 + py * 0.07) * 0.06;
          const field = dist + coastNoise;

          if (field < 0.94) {
            const isEdge = field > 0.78;
            const isGoldCluster = Math.abs(Math.round(gx * 0.7 + py * 1.1)) % 17 === 0;
            const isHighCluster = Math.abs(Math.round(gx * 1.3 - py * 0.8)) % 7 === 0;

            if (isEdge) {
              aCtx.fillStyle = 'rgba(125, 211, 252, 0.85)';
              eCtx.fillStyle = 'rgba(56, 189, 248, 0.72)';
              aCtx.fillRect(gx - 2, py - 2, 4, 4);
              eCtx.fillRect(gx - 2, py - 2, 4, 4);
            } else if (isGoldCluster) {
              aCtx.fillStyle = 'rgba(243, 213, 120, 0.92)';
              eCtx.fillStyle = 'rgba(243, 213, 120, 0.65)';
              aCtx.beginPath();
              aCtx.arc(gx, py, 2.8, 0, Math.PI * 2);
              aCtx.fill();
              eCtx.beginPath();
              eCtx.arc(gx, py, 2.6, 0, Math.PI * 2);
              eCtx.fill();
            } else if (isHighCluster) {
              aCtx.fillStyle = 'rgba(56, 189, 248, 0.78)';
              eCtx.fillStyle = 'rgba(14, 165, 233, 0.52)';
              aCtx.fillRect(gx - 2.2, py - 2.2, 4.4, 4.4);
              eCtx.fillRect(gx - 2, py - 2, 4, 4);
            } else {
              aCtx.fillStyle = 'rgba(148, 197, 245, 0.34)';
              eCtx.fillStyle = 'rgba(14, 116, 144, 0.28)';
              aCtx.fillRect(gx - 1.5, py - 1.5, 3, 3);
              eCtx.fillRect(gx - 1.5, py - 1.5, 3, 3);
            }
          }
        }
      }
    }

    // Subtle ocean floor micro-telemetry dashes
    aCtx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    aCtx.lineWidth = 1;
    for (let k = 0; k < 48; k++) {
      const ox = ((k * 317) % (width - 140)) + 70;
      const oy = ((k * 193) % (height - 160)) + 80;
      aCtx.beginPath();
      aCtx.moveTo(ox, oy);
      aCtx.lineTo(ox + 26, oy);
      aCtx.stroke();
    }
  }

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.wrapS = THREE.RepeatWrapping;
  albedoTex.wrapT = THREE.ClampToEdgeWrapping;

  const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
  emissiveTex.colorSpace = THREE.SRGBColorSpace;
  emissiveTex.wrapS = THREE.RepeatWrapping;
  emissiveTex.wrapT = THREE.ClampToEdgeWrapping;

  return { albedoTex, emissiveTex };
}

function createAzimuthDialTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    // Outer & inner technical rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 488, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, 444, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gold sector calibration arcs
    ctx.strokeStyle = 'rgba(230, 195, 92, 0.55)';
    ctx.lineWidth = 2.6;
    for (let s = 0; s < 4; s++) {
      const startAng = s * (Math.PI / 2) + 0.14;
      const endAng = startAng + 0.34;
      ctx.beginPath();
      ctx.arc(cx, cy, 472, startAng, endAng);
      ctx.stroke();
    }

    // 120 precision azimuth ticks
    for (let i = 0; i < 120; i++) {
      const ang = (i / 120) * Math.PI * 2;
      const isMajor = i % 10 === 0;
      const isMid = i % 5 === 0;
      const innerR = isMajor ? 448 : isMid ? 458 : 466;
      const outerR = 482;

      ctx.strokeStyle = isMajor
        ? 'rgba(243, 213, 120, 0.85)'
        : isMid
          ? 'rgba(125, 211, 252, 0.6)'
          : 'rgba(56, 189, 248, 0.26)';
      ctx.lineWidth = isMajor ? 2.4 : 1.2;

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
      ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const NetworkingGlobe3D: React.FC<NetworkingGlobe3DProps> = ({
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const mount = mountRef.current;
    if (!container || !mount) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let isSoftwareGl = false;

    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2');
      if (!probeGl) {
        isSoftwareGl = true;
      } else {
        const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probeGl.RENDERER;
        const gpu = String(probeGl.getParameter(param) || '');
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
        isSoftwareGl =
          /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      }

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const activeRenderer = renderer;
    activeRenderer.outputColorSpace = THREE.SRGBColorSpace;
    activeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    activeRenderer.toneMappingExposure = 1.22;
    activeRenderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    activeRenderer.setClearColor(0x000000, 0);

    const initWidth = Math.max(280, container.clientWidth || 520);
    const initHeight = Math.max(280, container.clientHeight || 420);
    activeRenderer.setSize(initWidth, initHeight);
    activeRenderer.domElement.style.display = 'block';
    activeRenderer.domElement.style.width = '100%';
    activeRenderer.domElement.style.height = '100%';
    mount.innerHTML = '';
    mount.appendChild(activeRenderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(activeRenderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      initWidth / initHeight,
      0.1,
      50
    );
    camera.position.set(0, 0.34, 4.35);
    camera.lookAt(0, 0, 0);

    // High-Contrast Technical Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x020617, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.2);
    keyLight.position.set(4.5, 4.2, 4.5);
    scene.add(keyLight);

    const cyanRimLight = new THREE.DirectionalLight(0x38bdf8, 2.0);
    cyanRimLight.position.set(-4.5, 2.2, -3.2);
    scene.add(cyanRimLight);

    const warmAccentLight = new THREE.DirectionalLight(0xfde68a, 1.15);
    warmAccentLight.position.set(3.2, -3.4, -2.8);
    scene.add(warmAccentLight);

    const globeGroup = new THREE.Group();
    globeGroup.rotation.x = 0.24;
    globeGroup.rotation.z = -0.11;
    scene.add(globeGroup);

    const disposables: Array<{ dispose: () => void }> = [];

    // 1. Primary Technical Core Sphere with Albedo + Emissive Tech Matrix
    const { albedoTex, emissiveTex } = createTechnicalGlobeTextures();
    const maxAniso = Math.min(8, activeRenderer.capabilities.getMaxAnisotropy());
    albedoTex.anisotropy = maxAniso;
    emissiveTex.anisotropy = maxAniso;
    disposables.push(albedoTex, emissiveTex);

    const coreGeo = new THREE.SphereGeometry(1.12, 64, 48);
    const coreMat = new THREE.MeshPhysicalMaterial({
      map: albedoTex,
      emissiveMap: emissiveTex,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.85,
      bumpMap: emissiveTex,
      bumpScale: 0.012,
      roughness: 0.34,
      metalness: 0.35,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    globeGroup.add(coreMesh);
    disposables.push(coreGeo, coreMat);

    // 2. Custom GLSL Radar Scan & Fresnel Holographic Overlay Shell
    const scanShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCyanColor: { value: new THREE.Color(0x38bdf8) },
        uGoldColor: { value: new THREE.Color(0xf3d578) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uCyanColor;
        uniform vec3 uGoldColor;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;

        void main() {
          float fresnel = pow(1.0 - clamp(dot(vNormalDir, vViewDir), 0.0, 1.0), 3.4);

          // Vertical sweeping telemetry scan band
          float scanY = fract(uTime * 0.24) * 2.4 - 1.2;
          float bandDist = abs(vLocalPos.y - scanY);
          float latScan = smoothstep(0.08, 0.0, bandDist);

          // Rotating longitudinal radar sweep beam
          float angle = atan(vLocalPos.z, vLocalPos.x);
          float sweepAngle = mod(uTime * 0.95, 6.2831853) - 3.1415926;
          float angDiff = mod(angle - sweepAngle + 6.2831853, 6.2831853);
          float radarSweep = smoothstep(0.55, 0.0, angDiff) * 0.45;

          // Precision micro-grid modulation
          float microLat = smoothstep(0.95, 1.0, abs(sin(vLocalPos.y * 28.0)));
          float microLon = smoothstep(0.96, 1.0, abs(sin(angle * 18.0)));
          float gridPulse = (microLat + microLon) * (0.14 + latScan * 0.65);

          vec3 col = uCyanColor * (fresnel * 0.68 + latScan * 0.52 + radarSweep + gridPulse);
          col += uGoldColor * (latScan * 0.28);

          float alpha = clamp(fresnel * 0.62 + latScan * 0.44 + radarSweep * 0.35 + gridPulse * 0.45, 0.0, 0.72);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const scanShellGeo = new THREE.SphereGeometry(1.132, 64, 48);
    const scanShell = new THREE.Mesh(scanShellGeo, scanShaderMat);
    globeGroup.add(scanShell);
    disposables.push(scanShellGeo, scanShaderMat);

    // 3. Volumetric Atmospheric Fresnel Corona Shell
    const atmoShaderMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColorInner: { value: new THREE.Color(0x0ea5e9) },
        uColorOuter: { value: new THREE.Color(0x1d4ed8) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          float rim = clamp(dot(-vNormalDir, vViewDir), 0.0, 1.0);
          float glow = pow(1.0 - rim, 3.6) * 0.72;
          vec3 col = mix(uColorOuter, uColorInner, 1.0 - rim);
          gl_FragColor = vec4(col, glow);
        }
      `,
    });
    const atmoGeo = new THREE.SphereGeometry(1.29, 48, 36);
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoShaderMat);
    globeGroup.add(atmoMesh);
    disposables.push(atmoGeo, atmoShaderMat);

    // 4. Dual Geodesic Engineering Lattice Frames
    const innerWireBase = new THREE.IcosahedronGeometry(1.148, 3);
    const innerWireGeo = new THREE.WireframeGeometry(innerWireBase);
    innerWireBase.dispose();
    const innerWireMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
    });
    const innerWireLines = new THREE.LineSegments(innerWireGeo, innerWireMat);
    globeGroup.add(innerWireLines);
    disposables.push(innerWireGeo, innerWireMat);

    const outerWireBase = new THREE.IcosahedronGeometry(1.225, 2);
    const outerWireGeo = new THREE.WireframeGeometry(outerWireBase);
    outerWireBase.dispose();
    const outerWireMat = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.08,
    });
    const outerWireLines = new THREE.LineSegments(outerWireGeo, outerWireMat);
    globeGroup.add(outerWireLines);
    disposables.push(outerWireGeo, outerWireMat);

    // 5. Precision Machined Telemetry Gimbal Rings & Azimuth Degree Dial
    const darkTitaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.45,
    });
    const cyanChromeMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.2,
    });
    const precisionGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6c35c,
      metalness: 0.95,
      roughness: 0.18,
      emissive: new THREE.Color(0x422006),
      emissiveIntensity: 0.25,
    });
    disposables.push(darkTitaniumMat, cyanChromeMat, precisionGoldMat);

    // Rotating Azimuth Calibration Dial Disc
    const dialTex = createAzimuthDialTexture();
    dialTex.anisotropy = maxAniso;
    const dialGeo = new THREE.RingGeometry(1.36, 1.68, 128);
    const dialMat = new THREE.MeshBasicMaterial({
      map: dialTex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const azimuthDial = new THREE.Mesh(dialGeo, dialMat);
    azimuthDial.rotation.x = Math.PI * 0.46;
    azimuthDial.rotation.y = 0.12;
    globeGroup.add(azimuthDial);
    disposables.push(dialTex, dialGeo, dialMat);

    // Machined Equatorial Titanium Track + 72 Degree Graduations
    const eqTrackGeo = new THREE.TorusGeometry(1.44, 0.011, 16, 144);
    const eqTrack = new THREE.Mesh(eqTrackGeo, darkTitaniumMat);
    eqTrack.rotation.x = Math.PI * 0.46;
    eqTrack.rotation.y = 0.12;
    globeGroup.add(eqTrack);
    disposables.push(eqTrackGeo);

    const tickCount = 72;
    const tickGeo = new THREE.BoxGeometry(0.008, 0.032, 0.014);
    const tickInstanced = new THREE.InstancedMesh(
      tickGeo,
      cyanChromeMat,
      tickCount
    );
    for (let i = 0; i < tickCount; i++) {
      const ang = (i / tickCount) * Math.PI * 2;
      _dummy.position.set(Math.cos(ang) * 1.44, Math.sin(ang) * 1.44, 0);
      _dummy.rotation.set(0, 0, ang + Math.PI / 2);
      const scaleY = i % 6 === 0 ? 1.45 : i % 3 === 0 ? 1.05 : 0.65;
      _dummy.scale.set(i % 6 === 0 ? 1.35 : 0.85, scaleY, 1);
      _dummy.updateMatrix();
      tickInstanced.setMatrixAt(i, _dummy.matrix);
    }
    tickInstanced.instanceMatrix.needsUpdate = true;
    tickInstanced.computeBoundingSphere();
    eqTrack.add(tickInstanced);
    disposables.push(tickGeo);

    // Inclined Cyan Orbital Relay Ring with 4 Satellite Trackers
    const satOrbitGeo = new THREE.TorusGeometry(1.57, 0.005, 12, 144);
    const satOrbit = new THREE.Mesh(satOrbitGeo, cyanChromeMat);
    satOrbit.rotation.x = -Math.PI * 0.31;
    satOrbit.rotation.y = -0.36;
    globeGroup.add(satOrbit);
    disposables.push(satOrbitGeo);

    const satNodeGeo = new THREE.OctahedronGeometry(0.024, 0);
    const satNodes = new THREE.InstancedMesh(satNodeGeo, precisionGoldMat, 4);
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2;
      _dummy.position.set(Math.cos(ang) * 1.57, Math.sin(ang) * 1.57, 0);
      _dummy.rotation.set(0, 0, ang);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      satNodes.setMatrixAt(s, _dummy.matrix);
    }
    satNodes.instanceMatrix.needsUpdate = true;
    satNodes.computeBoundingSphere();
    satOrbit.add(satNodes);
    disposables.push(satNodeGeo);

    // Secondary Gold Precision Meridian Gimbal Ring
    const meridianRingGeo = new THREE.TorusGeometry(1.69, 0.0045, 12, 144);
    const meridianRing = new THREE.Mesh(meridianRingGeo, precisionGoldMat);
    meridianRing.rotation.x = Math.PI * 0.16;
    meridianRing.rotation.y = 0.58;
    globeGroup.add(meridianRing);
    disposables.push(meridianRingGeo);

    // 6. 24 Global Tech Hubs: Base Pads, Vertical Telemetry Spires, Apex Beacons, & Pulse Rings
    const hubVectors = GLOBAL_TECH_HUBS.map((h) =>
      latLonToVec3(h.lat, h.lon, 1.125)
    );

    const padGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.008, 12);
    const padInstanced = new THREE.InstancedMesh(
      padGeo,
      darkTitaniumMat,
      hubVectors.length
    );

    const spireGeo = new THREE.CylinderGeometry(0.0026, 0.0048, 0.115, 8);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.9,
    });
    const spireInstanced = new THREE.InstancedMesh(
      spireGeo,
      spireMat,
      hubVectors.length
    );

    const apexGeo = new THREE.OctahedronGeometry(0.012, 0);
    const apexMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
    });
    const apexInstanced = new THREE.InstancedMesh(
      apexGeo,
      apexMat,
      hubVectors.length
    );

    const pulseRingGeo = new THREE.RingGeometry(0.022, 0.031, 24);
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pulseRingInstanced = new THREE.InstancedMesh(
      pulseRingGeo,
      pulseRingMat,
      hubVectors.length
    );

    const spireHeights = hubVectors.map((_, idx) =>
      idx % 4 === 0 ? 1.38 : idx % 2 === 0 ? 1.05 : 0.78
    );

    hubVectors.forEach((pos, idx) => {
      _dirVec.copy(pos).normalize();
      _quat.setFromUnitVectors(_upVec, _dirVec);

      // Machined base pad
      _dummy.position.copy(pos);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      padInstanced.setMatrixAt(idx, _dummy.matrix);

      // Radial telemetry laser spire
      const hScale = spireHeights[idx];
      const spireLen = 0.115 * hScale;
      _dummy.position.copy(_dirVec).multiplyScalar(1.125 + spireLen * 0.5);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(1, hScale, 1);
      _dummy.updateMatrix();
      spireInstanced.setMatrixAt(idx, _dummy.matrix);

      // Apex diamond beacon
      _dummy.position.copy(_dirVec).multiplyScalar(1.125 + spireLen + 0.012);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.setScalar(idx % 4 === 0 ? 1.25 : 0.9);
      _dummy.updateMatrix();
      apexInstanced.setMatrixAt(idx, _dummy.matrix);
    });
    padInstanced.instanceMatrix.needsUpdate = true;
    padInstanced.computeBoundingSphere();
    spireInstanced.instanceMatrix.needsUpdate = true;
    spireInstanced.computeBoundingSphere();
    apexInstanced.instanceMatrix.needsUpdate = true;
    apexInstanced.computeBoundingSphere();

    globeGroup.add(padInstanced, spireInstanced, apexInstanced, pulseRingInstanced);
    disposables.push(
      padGeo,
      spireGeo,
      spireMat,
      apexGeo,
      apexMat,
      pulseRingGeo,
      pulseRingMat
    );

    // 7. Great-Circle High-Altitude Telemetry Tubes + Dual-Speed Data Packets
    const arcCurves: THREE.QuadraticBezierCurve3[] = [];
    const cyanArcMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.68,
    });
    const goldArcMat = new THREE.MeshStandardMaterial({
      color: 0xf3d578,
      emissive: 0xb45309,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.72,
    });
    disposables.push(cyanArcMat, goldArcMat);

    NETWORK_ROUTES.forEach(([fromIdx, toIdx], routeIdx) => {
      const start = hubVectors[fromIdx];
      const end = hubVectors[toIdx];
      if (!start || !end) return;

      const dist = start.distanceTo(end);
      const mid = new THREE.Vector3()
        .addVectors(start, end)
        .multiplyScalar(0.5)
        .normalize()
        .multiplyScalar(1.15 + dist * 0.31);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      arcCurves.push(curve);

      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.0036, 6, false);
      const arcTube = new THREE.Mesh(
        tubeGeo,
        routeIdx % 3 === 0 ? goldArcMat : cyanArcMat
      );
      globeGroup.add(arcTube);
      disposables.push(tubeGeo);
    });

    // Primary luminous data packets + trailing echo nodes
    const packetGeo = new THREE.SphereGeometry(0.016, 10, 10);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const packetInstanced = new THREE.InstancedMesh(
      packetGeo,
      packetMat,
      arcCurves.length
    );
    packetInstanced.frustumCulled = false;

    const echoGeo = new THREE.SphereGeometry(0.01, 8, 8);
    const echoMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const echoInstanced = new THREE.InstancedMesh(
      echoGeo,
      echoMat,
      arcCurves.length
    );
    echoInstanced.frustumCulled = false;

    globeGroup.add(packetInstanced, echoInstanced);
    disposables.push(packetGeo, packetMat, echoGeo, echoMat);

    // 8. Spatial Engineering Particle Coordinate Field
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 4.2 + (i % 9) * 0.52;
      const theta = ((i * 137.508) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / starCount);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(starPositions, 3)
    );
    const starMat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.024,
      transparent: true,
      opacity: 0.45,
      sizeAttenuation: true,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);
    disposables.push(starGeo, starMat);

    if (!isSoftwareGl) {
      activeRenderer.compile(scene, camera);
    }

    // Interactive Drag-to-Rotate with Smooth Exponential Damping
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let velX = 0;
    let velY = 0;

    const canvasEl = activeRenderer.domElement;
    canvasEl.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvasEl.style.cursor = 'grabbing';
      try {
        canvasEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture restriction
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      velY = dx * 0.0055;
      velX = dy * 0.004;
      globeGroup.rotation.y += velY;
      globeGroup.rotation.x = THREE.MathUtils.clamp(
        globeGroup.rotation.x + velX,
        -0.58,
        0.78
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      canvasEl.style.cursor = 'grab';
      try {
        canvasEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };

    const onContextRestored = () => {
      setWebglFailed(false);
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointermove', onPointerMove);
    canvasEl.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('pointercancel', onPointerUp);
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(240, Math.round(entry.contentRect.width));
      const h = Math.max(240, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      activeRenderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsedTotal = 0;

    function afterDraw(cb: () => void) {
      const gl = activeRenderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updatePulseRings(time: number) {
      for (let i = 0; i < hubVectors.length; i++) {
        const pos = hubVectors[i];
        _dirVec.copy(pos).normalize();
        _quat.setFromUnitVectors(_ringUpVec, _dirVec);

        const phase = (time * 0.55 + i * 0.19) % 1;
        const ringScale = 0.65 + phase * 1.45;

        _dummy.position.copy(_dirVec).multiplyScalar(1.132);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.setScalar(ringScale);
        _dummy.updateMatrix();
        pulseRingInstanced.setMatrixAt(i, _dummy.matrix);
      }
      pulseRingInstanced.instanceMatrix.needsUpdate = true;
    }

    updatePulseRings(0);

    function tick(now = performance.now()) {
      if (disposed) return;
      const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += delta;

      scanShaderMat.uniforms.uTime.value = elapsedTotal;

      if (!prefersReducedMotion) {
        if (!isDragging) {
          velY = THREE.MathUtils.damp(velY, 0, 5, delta);
          velX = THREE.MathUtils.damp(velX, 0, 5, delta);
          globeGroup.rotation.y += delta * 0.24 + velY;
          globeGroup.rotation.x = THREE.MathUtils.damp(
            globeGroup.rotation.x + velX,
            0.24,
            1.2,
            delta
          );
        }

        azimuthDial.rotation.z += delta * 0.16;
        eqTrack.rotation.z -= delta * 0.08;
        satOrbit.rotation.z += delta * 0.22;
        meridianRing.rotation.z -= delta * 0.14;
        outerWireLines.rotation.y -= delta * 0.06;
        starField.rotation.y -= delta * 0.025;

        updatePulseRings(elapsedTotal);

        for (let i = 0; i < arcCurves.length; i++) {
          const t = (elapsedTotal * 0.36 + i * 0.17) % 1;
          arcCurves[i].getPoint(t, _packetPos);
          _dummy.position.copy(_packetPos);
          _dummy.rotation.set(0, 0, 0);
          const pulse = 0.72 + 0.45 * Math.sin(t * Math.PI);
          _dummy.scale.setScalar(pulse);
          _dummy.updateMatrix();
          packetInstanced.setMatrixAt(i, _dummy.matrix);

          // Reverse-direction / trailing gold telemetry packet
          const echoT = (1 - ((elapsedTotal * 0.28 + i * 0.23) % 1) + 1) % 1;
          arcCurves[i].getPoint(echoT, _echoPos);
          _dummy.position.copy(_echoPos);
          _dummy.scale.setScalar(0.75 + 0.3 * Math.sin(echoT * Math.PI));
          _dummy.updateMatrix();
          echoInstanced.setMatrixAt(i, _dummy.matrix);
        }
        packetInstanced.instanceMatrix.needsUpdate = true;
        echoInstanced.instanceMatrix.needsUpdate = true;
      }

      activeRenderer.render(scene, camera);

      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick(performance.now());

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      canvasEl.removeEventListener('pointermove', onPointerMove);
      canvasEl.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('pointercancel', onPointerUp);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);

      for (const item of disposables) {
        item.dispose();
      }
      envTarget.dispose();
      activeRenderer.dispose();
      mount.innerHTML = '';
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-gradient-to-br from-[#020817] via-[#071D3D] to-[#123A70] overflow-hidden select-none ${className}`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {webglFailed && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#030814] via-[#071A36] to-[#0E2954] p-6">
          <svg
            viewBox="0 0 240 240"
            className="w-52 h-52 opacity-90"
            aria-label="Technical 3D Network Globe"
          >
            <circle
              cx="120"
              cy="120"
              r="90"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.6"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <circle
              cx="120"
              cy="120"
              r="72"
              fill="none"
              stroke="#0EA5E9"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <ellipse
              cx="120"
              cy="120"
              rx="90"
              ry="34"
              fill="none"
              stroke="#E6C35C"
              strokeOpacity="0.7"
              strokeWidth="1.5"
            />
            <ellipse
              cx="120"
              cy="120"
              rx="36"
              ry="90"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
            <circle cx="80" cy="96" r="4" fill="#38BDF8" />
            <circle cx="155" cy="112" r="4" fill="#F3D578" />
            <circle cx="122" cy="70" r="4" fill="#38BDF8" />
            <circle cx="105" cy="154" r="4" fill="#F3D578" />
          </svg>
        </div>
      )}
    </div>
  );
};
