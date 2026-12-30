/**
 * src/scene/StillMotionOcean.js
 * STILL MOTION — Photorealistic, monochromatic Three.js + GLSL ocean environment.
 * Everything appears still; nothing is actually still.
 */
import * as THREE from 'three';

const THEME_PALETTES = {
  dark: {
    bg: 0x080808,
    deep: 0x050507,
    mid: 0x3b404a,
    skyHorizon: 0x7c828e,
    skyZenith: 0x09090b,
    highlight: 0xf5f5f5,
    scarlet: 0xd71920,
    mistDensity: 0.0155,
    exposure: 1.32
  },
  light: {
    bg: 0xf4f4f2,
    deep: 0x26282c,
    mid: 0x52565e,
    skyHorizon: 0xe6e6e3,
    skyZenith: 0xf4f4f2,
    highlight: 0xffffff,
    scarlet: 0xb8291f,
    mistDensity: 0.0185,
    exposure: 0.96
  },
  purple: {
    bg: 0x07050d,
    deep: 0x06040c,
    mid: 0x423564,
    skyHorizon: 0x7e68b0,
    skyZenith: 0x07050d,
    highlight: 0xf5f0ff,
    scarlet: 0xd71920,
    mistDensity: 0.0155,
    exposure: 1.34
  }
};

function normalizeTheme(t) {
  return t === 'light' || t === 'purple' ? t : 'dark';
}

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointerWorld;
  uniform vec2 uPointerDir;
  uniform float uPointerActive;
  uniform float uWakeStrength;
  uniform vec4 uRipples[8];

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;

  // True Gerstner (trochoidal) wave helper: sharpens crests & flattens troughs naturally
  void gerstnerWave(
    vec2 pos,
    vec2 dir,
    float steepness,
    float wavelength,
    float speedScale,
    float t,
    inout vec3 disp,
    inout vec3 tangent,
    inout vec3 binormal
  ) {
    float k = 6.2831853 / wavelength;
    float c = sqrt(9.8 / k) * speedScale;
    vec2 d = normalize(dir);
    float f = k * (dot(d, pos) - c * t);
    float a = steepness / k;

    float cosF = cos(f);
    float sinF = sin(f);

    disp.x += d.x * (a * cosF);
    disp.y += a * sinF;
    disp.z += d.y * (a * cosF);

    tangent += vec3(
      -d.x * d.x * (steepness * sinF),
      d.x * (steepness * cosF),
      -d.x * d.y * (steepness * sinF)
    );
    binormal += vec3(
      -d.x * d.y * (steepness * sinF),
      d.y * (steepness * cosF),
      -d.y * d.y * (steepness * sinF)
    );
  }

  float rippleDisplacement(vec2 p, float t) {
    float h = 0.0;

    // Gentle velocity-driven glide wake (zero oscillation when cursor is stationary)
    if (uWakeStrength > 0.001) {
      vec2 rel = p - uPointerWorld;
      float behind = -dot(rel, uPointerDir);
      float perp = length(rel + uPointerDir * behind);
      if (behind > -0.6 && behind < 5.5) {
        float wakeWidth = 0.35 + max(0.0, behind) * 0.34;
        float env = exp(-pow(perp / wakeWidth, 2.0)) * exp(-max(0.0, behind) * 0.45) * smoothstep(-0.6, 0.2, behind);
        float vWave = cos(perp * 3.8 - max(0.0, behind) * 1.4) * 0.032;
        h += (vWave - 0.015) * env * uWakeStrength;
      }
    }

    // Dispersive multi-ring water drop / glide ripples
    for (int i = 0; i < 8; i++) {
      vec4 rp = uRipples[i];
      if (rp.w > 0.001) {
        float age = max(0.0, t - rp.z);
        if (age < 7.5) {
          float dist = length(p - rp.xy);
          float radius = age * 2.15;
          float packetWidth = 0.72 + age * 0.48;
          float packet = exp(-pow((dist - radius) / packetWidth, 2.0));
          float decay = exp(-age * 0.58) * exp(-dist * 0.065);
          // Initial soft surface dimple on impact
          float impactDimple = -exp(-dist * 1.35) * exp(-age * 4.2) * 0.075;
          // Dispersive wave train inside the expanding packet
          float wave = sin(dist * 3.1 - age * 6.4) * packet * decay * 0.068;
          h += (wave + impactDimple) * rp.w;
        }
      }
    }
    return h;
  }

  void main() {
    vec4 baseWorld = modelMatrix * vec4(position, 1.0);
    vec2 xz = baseWorld.xz;

    vec3 disp = vec3(0.0);
    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);

    // 5 cohesive low-key ocean swells moving in a natural unified swell train
    gerstnerWave(xz, vec2(0.32, 0.95),  0.14, 24.0, 0.28, uTime, disp, tangent, binormal);
    gerstnerWave(xz, vec2(0.58, 0.81),  0.11, 15.5, 0.26, uTime, disp, tangent, binormal);
    gerstnerWave(xz, vec2(-0.18, 0.98), 0.08, 10.2, 0.24, uTime, disp, tangent, binormal);
    gerstnerWave(xz, vec2(0.76, 0.65),  0.05,  6.8, 0.23, uTime, disp, tangent, binormal);
    gerstnerWave(xz, vec2(-0.42, 0.91), 0.035, 4.7, 0.22, uTime, disp, tangent, binormal);

    // Smooth cursor ripple propagation without stationary oscillation
    float eps = 0.24;
    float rC = rippleDisplacement(xz, uTime);
    float rX = rippleDisplacement(xz + vec2(eps, 0.0), uTime);
    float rZ = rippleDisplacement(xz + vec2(0.0, eps), uTime);
    disp.y += rC;
    tangent.y += (rX - rC) / eps;
    binormal.y += (rZ - rC) / eps;

    vec3 finalWorld = baseWorld.xyz + disp;
    vec3 n = normalize(cross(binormal, tangent));

    vWorldPos = finalWorld;
    vNormal = n;
    vCrest = smoothstep(-0.12, 0.38, disp.y);

    gl_Position = projectionMatrix * viewMatrix * vec4(finalWorld, 1.0);
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uMidColor;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  uniform vec3 uHighlightColor;
  uniform vec3 uScarletColor;
  uniform float uMistDensity;
  uniform vec2 uPointerWorld;
  uniform float uPointerActive;
  uniform vec4 uRipples[8];

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * valueNoise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  // Fine fragment-level ripple normal perturbation so silver highlights shimmer naturally on clicks/hover
  float fineRippleHeight(vec2 p, float t) {
    float h = 0.0;
    for (int i = 0; i < 8; i++) {
      vec4 rp = uRipples[i];
      if (rp.w > 0.001) {
        float age = max(0.0, t - rp.z);
        if (age < 7.5) {
          float dist = length(p - rp.xy);
          float radius = age * 2.15;
          float packetWidth = 0.72 + age * 0.48;
          float packet = exp(-pow((dist - radius) / packetWidth, 2.0));
          float decay = exp(-age * 0.58) * exp(-dist * 0.065);
          h += sin(dist * 6.2 - age * 10.5) * packet * decay * rp.w * 0.018;
        }
      }
    }
    return h;
  }

  // Domain-warped anisotropic micro-ripples stretched across the swell crests
  float capillaryHeight(vec2 p, float t) {
    vec2 swellAlign = vec2(p.x * 0.62, p.y * 1.48);
    float warp = fbm(swellAlign * 0.28 + vec2(t * 0.025, t * 0.045));
    vec2 q = swellAlign * 0.65 + vec2(warp * 1.35, -warp * 0.95);
    float h1 = fbm(q + vec2(t * 0.03, t * 0.07));
    float h2 = fbm(q * 2.15 + vec2(-t * 0.05, t * 0.08));
    return h1 * 0.68 + h2 * 0.32 + fineRippleHeight(p, t);
  }

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float dist = length(cameraPosition - vWorldPos);

    // Distance-attenuated capillary micro-normals for crisp, shimmer-free highlights
    float detailFade = exp(-dist * 0.022);
    float eps = 0.11;
    float c0 = capillaryHeight(vWorldPos.xz, uTime);
    float cx = capillaryHeight(vWorldPos.xz + vec2(eps, 0.0), uTime);
    float cz = capillaryHeight(vWorldPos.xz + vec2(0.0, eps), uTime);

    vec3 microN = vec3((c0 - cx) / eps, 1.0, (c0 - cz) / eps);
    vec3 N = normalize(mix(vNormal, normalize(vNormal + vec3(microN.x, 0.0, microN.z) * 0.22), detailFade));

    // Soft nocturnal moonlight with subtle environmental breathing
    float lightBreath = 0.94 + 0.06 * sin(uTime * 0.16);
    vec3 L = normalize(vec3(0.32, 0.21, -0.92));
    vec3 H = normalize(L + V);

    // Schlick Fresnel (F0 = 0.02)
    float NdotV = max(dot(N, V), 0.001);
    float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);

    // Dual-lobe specular: crisp silver crest glints + soft satin sheen
    float NdotH = max(dot(N, H), 0.0);
    float specTight = pow(NdotH, 120.0) * 1.45 * detailFade;
    float specBroad = pow(NdotH, 16.0) * 0.42;

    // Sky reflection gradient
    vec3 R = reflect(-V, N);
    float skyT = clamp(R.y * 1.5, 0.0, 1.0);
    vec3 skyReflect = mix(uSkyHorizon, uSkyZenith, skyT);

    // Deep abyssal troughs & subtle crest tone
    vec3 waterBody = mix(uDeepColor, uMidColor, vCrest * 0.44 + NdotV * 0.14);
    vec3 color = mix(waterBody, skyReflect, clamp(fresnel * 0.84, 0.0, 0.93));

    // Silver-white moonlight highlights
    color += uHighlightColor * (specTight + specBroad * (0.4 + vCrest * 0.6)) * lightBreath;

    // Subtle atmospheric moving mist near the horizon
    float mistNoise = fbm(vWorldPos.xz * 0.024 + vec2(uTime * 0.011, uTime * 0.005));
    float fogFactor = 1.0 - exp(-pow(dist * uMistDensity, 1.38));
    vec3 mistColor = mix(uSkyZenith, uSkyHorizon, 0.32 + mistNoise * 0.25);
    color = mix(color, mistColor, clamp(fogFactor, 0.0, 1.0));

    // Minimal #D71920 scarlet interaction pinpoint & hairline ring on the water surface
    if (uPointerActive > 0.01) {
      float pDist = length(vWorldPos.xz - uPointerWorld);
      float dotMark = 1.0 - smoothstep(0.028, 0.085, pDist);
      float ringMark = exp(-pow((pDist - 0.36) / 0.02, 2.0)) * 0.5;
      float scarletAlpha = (dotMark * 0.86 + ringMark) * uPointerActive * (1.0 - clamp(fogFactor * 1.4, 0.0, 1.0));
      color = mix(color, uScarletColor, clamp(scarletAlpha, 0.0, 0.9));
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;

(function initStillMotionOcean() {
  'use strict';

  const wrap = document.getElementById('heroOceanWrap');
  const hero = document.getElementById('hero');
  if (!wrap || !hero) return;

  let booted = false;
  let oceanController = null;

  function bootOcean() {
    if (booted) return;
    booted = true;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeTheme = normalizeTheme(document.documentElement.getAttribute('data-theme'));

  function triggerFallback() {
    wrap.classList.add('ocean-fallback');
  }

  let renderer;
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl'))) {
      triggerFallback();
      return;
    }
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
    } catch (primaryErr) {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false
      });
    }
  } catch (err) {
    console.warn('[StillMotionOcean] WebGL unavailable:', err);
    triggerFallback();
    return;
  }

  try {
    const getSize = () => ({
      w: Math.max(1, wrap.clientWidth || window.innerWidth),
      h: Math.max(1, wrap.clientHeight || window.innerHeight)
    });

    const sz0 = getSize();
    const isMobile = window.innerWidth <= 640;
    const isTablet = window.innerWidth > 640 && window.innerWidth <= 960;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
    renderer.setSize(sz0.w, sz0.h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = THEME_PALETTES[activeTheme].exposure;

    wrap.innerHTML = '';
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pal0 = THEME_PALETTES[activeTheme];
    scene.background = new THREE.Color(pal0.bg);

    const camera = new THREE.PerspectiveCamera(32, sz0.w / sz0.h, 0.2, 220);

    const applyCameraLayout = (scrollProgress) => {
      const w = window.innerWidth;
      const s = Math.max(0, Math.min(1, scrollProgress || 0));
      if (w <= 640) {
        camera.position.set(0, 3.15 + s * 0.45, 11.2);
        camera.lookAt(0, -1.85 - s * 0.35, -34);
      } else if (w <= 960) {
        camera.position.set(-1.1, 2.4 + s * 0.5, 11.6);
        camera.lookAt(2.2, 0.3 - s * 0.4, -34);
      } else {
        camera.position.set(-2.5, 2.32 + s * 0.55, 11.4);
        camera.lookAt(4.4, 0.32 - s * 0.42, -34);
      }
    };
    applyCameraLayout(0);

    // Subdivided plane scaled by device tier
    const segs = isMobile ? 88 : (isTablet ? 136 : 200);
    const oceanGeo = new THREE.PlaneGeometry(180, 180, segs, segs);
    oceanGeo.rotateX(-Math.PI * 0.5);

    const uniforms = {
      uTime: { value: 12.4 },
      uDeepColor: { value: new THREE.Color(pal0.deep) },
      uMidColor: { value: new THREE.Color(pal0.mid) },
      uSkyHorizon: { value: new THREE.Color(pal0.skyHorizon) },
      uSkyZenith: { value: new THREE.Color(pal0.skyZenith) },
      uHighlightColor: { value: new THREE.Color(pal0.highlight) },
      uScarletColor: { value: new THREE.Color(pal0.scarlet) },
      uMistDensity: { value: pal0.mistDensity },
      uPointerWorld: { value: new THREE.Vector2(4.0, -8.0) },
      uPointerDir: { value: new THREE.Vector2(0.0, -1.0) },
      uPointerActive: { value: 0.0 },
      uWakeStrength: { value: 0.0 },
      uRipples: {
        value: [
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0)
        ]
      }
    };

    const oceanMat = new THREE.ShaderMaterial({
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
      uniforms
    });

    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(2.0, 0.0, -56.0);
    scene.add(oceanMesh);

    // Theme switching
    const applyTheme = (nextTheme) => {
      const t = normalizeTheme(nextTheme);
      if (t === activeTheme) return;
      activeTheme = t;
      const p = THEME_PALETTES[t];
      scene.background.setHex(p.bg);
      uniforms.uDeepColor.value.setHex(p.deep);
      uniforms.uMidColor.value.setHex(p.mid);
      uniforms.uSkyHorizon.value.setHex(p.skyHorizon);
      uniforms.uSkyZenith.value.setHex(p.skyZenith);
      uniforms.uHighlightColor.value.setHex(p.highlight);
      uniforms.uScarletColor.value.setHex(p.scarlet);
      uniforms.uMistDensity.value = p.mistDensity;
      renderer.toneMappingExposure = p.exposure;
      if (reduceMotion) renderer.render(scene, camera);
    };

    window.addEventListener('themechange', (e) => {
      applyTheme(e?.detail?.theme || document.documentElement.getAttribute('data-theme'));
    });

    new MutationObserver(() => {
      const t = document.documentElement.getAttribute('data-theme');
      if (t) applyTheme(t);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // Raycast onto horizontal water plane (y = 0) for subtle disturbance & scarlet point
    const raycaster = new THREE.Raycaster();
    const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ndc = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();

    let targetPtrX = 4.0;
    let targetPtrZ = -8.0;
    let targetPtrActive = 0.0;
    let targetWake = 0.0;
    let targetDirX = 0.0;
    let targetDirZ = -1.0;
    let rippleIdx = 0;
    let lastRippleAt = 0;
    let lastPointerDist = 0;
    let lastMoveAt = 0;

    const pushRipple = (x, z, strength) => {
      uniforms.uRipples.value[rippleIdx].set(x, z, uniforms.uTime.value, strength);
      rippleIdx = (rippleIdx + 1) % 8;
    };

    const onPointerMove = (e) => {
      if (reduceMotion || window.innerWidth <= 640) return;
      const rect = wrap.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(waterPlane, hitPoint)) {
        // Clamp interaction point to believable foreground/midground water
        if (hitPoint.z < 6 && hitPoint.z > -42 && Math.abs(hitPoint.x) < 32) {
          const dx = hitPoint.x - targetPtrX;
          const dz = hitPoint.z - targetPtrZ;
          const moved = Math.hypot(dx, dz);
          if (moved > 0.02) {
            targetDirX = dx / moved;
            targetDirZ = dz / moved;
            targetWake = Math.min(1.0, moved * 2.2);
            lastMoveAt = performance.now();
          }
          targetPtrX = hitPoint.x;
          targetPtrZ = hitPoint.z;
          targetPtrActive = 1.0;

          const now = performance.now();
          lastPointerDist += moved;
          if (lastPointerDist > 1.8 && now - lastRippleAt > 240) {
            pushRipple(hitPoint.x, hitPoint.z, 0.42);
            lastRippleAt = now;
            lastPointerDist = 0;
          }
          return;
        }
      }
      targetPtrActive = 0.0;
      targetWake = 0.0;
    };

    const onPointerLeave = () => {
      targetPtrActive = 0.0;
      targetWake = 0.0;
    };

    const onPointerDown = (e) => {
      if (reduceMotion || window.innerWidth <= 640) return;
      if (e.target && e.target.closest && e.target.closest('a, button')) return;
      onPointerMove(e);
      if (targetPtrActive > 0.5) {
        pushRipple(targetPtrX, targetPtrZ, 1.0);
      }
    };

    hero.addEventListener('pointermove', onPointerMove, { passive: true });
    hero.addEventListener('pointerleave', onPointerLeave);
    hero.addEventListener('pointerdown', onPointerDown, { passive: true });

    // Subtle scroll-linked camera drift
    let scrollTarget = 0;
    let scrollCurrent = 0;
    const onScroll = () => {
      const heroH = Math.max(1, hero.offsetHeight || window.innerHeight);
      const y = window.scrollY || window.pageYOffset || 0;
      scrollTarget = Math.max(0, Math.min(1, y / heroH));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    if (window.lenis && typeof window.lenis.on === 'function') {
      window.lenis.on('scroll', onScroll);
    }
    onScroll();
    scrollCurrent = scrollTarget;

    // Resize handling
    const onResize = () => {
      const { w, h } = getSize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w <= 640 ? 1.25 : 1.75));
      renderer.setSize(w, h);
      applyCameraLayout(scrollCurrent);
      if (reduceMotion) renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize, { passive: true });

    // Render loop with offscreen, tab visibility, and active-mode pause
    let rafId = null;
    let inView = true;
    let isSceneActive = document.documentElement.getAttribute('data-hero-scene') === 'ocean';
    let pauseTimer = null;
    let lastNow = performance.now();

    const renderTick = (now) => {
      if (!inView || document.hidden || !isSceneActive) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      uniforms.uTime.value += dt;
      if (now - lastMoveAt > 90) targetWake = 0.0;
      uniforms.uPointerWorld.value.x += (targetPtrX - uniforms.uPointerWorld.value.x) * Math.min(1, dt * 6.0);
      uniforms.uPointerWorld.value.y += (targetPtrZ - uniforms.uPointerWorld.value.y) * Math.min(1, dt * 6.0);
      uniforms.uPointerDir.value.x += (targetDirX - uniforms.uPointerDir.value.x) * Math.min(1, dt * 5.0);
      uniforms.uPointerDir.value.y += (targetDirZ - uniforms.uPointerDir.value.y) * Math.min(1, dt * 5.0);
      uniforms.uPointerActive.value += (targetPtrActive - uniforms.uPointerActive.value) * Math.min(1, dt * 3.0);
      uniforms.uWakeStrength.value += (targetWake - uniforms.uWakeStrength.value) * Math.min(1, dt * (targetWake > uniforms.uWakeStrength.value ? 6.0 : 2.2));

      scrollCurrent += (scrollTarget - scrollCurrent) * Math.min(1, dt * 4.0);
      applyCameraLayout(scrollCurrent);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderTick);
    };

    const syncLoop = () => {
      if (reduceMotion) {
        if (isSceneActive) renderer.render(scene, camera);
        return;
      }
      if (inView && !document.hidden && isSceneActive) {
        if (!rafId) {
          lastNow = performance.now();
          rafId = requestAnimationFrame(renderTick);
        }
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    oceanController = (mode) => {
      clearTimeout(pauseTimer);
      if (mode === 'ocean') {
        isSceneActive = true;
        onResize();
        syncLoop();
      } else {
        pauseTimer = setTimeout(() => {
          isSceneActive = false;
          syncLoop();
        }, 950);
      }
    };

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        syncLoop();
      }, { threshold: 0.01 }).observe(hero);
    }
    document.addEventListener('visibilitychange', syncLoop);

    // Initial render
    syncLoop();

    window.__disposeStillMotionOcean = () => {
      clearTimeout(pauseTimer);
      if (rafId) cancelAnimationFrame(rafId);
      hero.removeEventListener('pointermove', onPointerMove);
      hero.removeEventListener('pointerleave', onPointerLeave);
      hero.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', syncLoop);
      oceanGeo.dispose();
      oceanMat.dispose();
      renderer.dispose();
    };
  } catch (err) {
    console.warn('[StillMotionOcean] Render init failed:', err);
    triggerFallback();
  }
  } // end bootOcean

  if (document.documentElement.getAttribute('data-hero-scene') === 'ocean') {
    bootOcean();
  }

  window.addEventListener('heroscenechange', (e) => {
    const mode = e?.detail?.mode || document.documentElement.getAttribute('data-hero-scene');
    if (mode === 'ocean') {
      if (!booted) bootOcean();
      if (oceanController) oceanController('ocean');
    } else if (oceanController) {
      oceanController('contour');
    }
  });
})();
