/**
 * src/scene/MonolithScene.js
 * Lightweight, ultra-sleek real-time 3D Liquid Chrome & Obsidian Monolith hero sculpture.
 * Studio-lit procedural softbox reflections, subtle chromatic Fresnel sheen,
 * harmonic liquid-metal surface motion, damped mouse tilt, and seamless fade-out
 * locked precisely to #profile ("WHO I AM") reaching the top of the viewport.
 */
import * as THREE from 'three';

const THEMES = {
  dark: {
    bg: 0x060608,
    rimA: 0xf4f6f9,
    rimB: 0x8ea0b8,
    rimC: 0x262b33,
    coreDark: 0x07080b,
    metalTint: 0xeef1f5,
    accent: 0xe8edf2,
    monolithColor: 0x0d0f13,
    monolithRough: 0.24,
    ringOpacity: 0.22,
    dispersion: 0.16,
    exposure: 1.08
  },
  light: {
    bg: 0xf4f4f2,
    rimA: 0xffffff,
    rimB: 0x9aa3ad,
    rimC: 0x1c2026,
    coreDark: 0x25282e,
    metalTint: 0xcbd0d6,
    accent: 0x181b20,
    monolithColor: 0x202329,
    monolithRough: 0.18,
    ringOpacity: 0.18,
    dispersion: 0.08,
    exposure: 1.02
  },
  purple: {
    bg: 0x07050d,
    rimA: 0xf3ecff,
    rimB: 0x9e7ae8,
    rimC: 0x23173a,
    coreDark: 0x090612,
    metalTint: 0xe8defa,
    accent: 0xc4a8ff,
    monolithColor: 0x100c1a,
    monolithRough: 0.22,
    ringOpacity: 0.26,
    dispersion: 0.34,
    exposure: 1.12
  }
};

function normalizeTheme(t) {
  return t === 'light' || t === 'purple' ? t : 'dark';
}

(function initMonolithScene() {
  'use strict';

  const mount = document.getElementById('floatingUniverseMount');
  if (!mount) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeTheme = normalizeTheme(document.documentElement.getAttribute('data-theme'));

  function triggerNoWebglNotice() {
    document.documentElement.classList.add('no-webgl');
    const n = document.getElementById('noWebglNotice');
    if (n) n.hidden = false;
    mount.classList.add('mono-fallback');
  }

  let renderer;
  try {
    const test = document.createElement('canvas');
    if (!(test.getContext('webgl2') || test.getContext('webgl') || test.getContext('experimental-webgl'))) {
      triggerNoWebglNotice();
      return;
    }
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (primaryErr) {
      console.warn('[Monolith] Primary WebGLRenderer failed, retrying safe context:', primaryErr);
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true
      });
    }
  } catch (err) {
    console.warn('[Monolith] WebGL unavailable:', err);
    triggerNoWebglNotice();
    return;
  }

  const getSize = () => ({ w: Math.max(1, window.innerWidth), h: Math.max(1, window.innerHeight) });
  const initSz = getSize();
  const isMobile = initSz.w <= 900;

  function bootScene() {

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2.0));
  renderer.setSize(initSz.w, initSz.h);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = THEMES[activeTheme].exposure;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.opacity = '0';
  renderer.domElement.style.transition = reduceMotion ? 'none' : 'opacity 0.65s ease';
  mount.innerHTML = '';
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, initSz.w / initSz.h, 0.1, 60);
  camera.position.set(0, 0, isMobile ? 10.6 : 8.6);

  const cfg0 = THEMES[activeTheme];
  const heroGroup = new THREE.Group();
  let baseY = 0.08;

  // Fluid frustum-aware sizing so the sculpture scales harmoniously on every device size
  const layoutGroup = () => {
    const { w, h } = getSize();
    const aspect = w / h;
    const fovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const zOffset = w <= 900 ? -1.2 : 0;
    const dist = camera.position.z - zOffset;
    const visH = 2 * Math.tan(fovRad) * dist;
    const visW = visH * aspect;
    const sculptureDiameter = 5.24;

    if (w <= 640) {
      const targetSize = Math.min(visW * 0.84, visH * 0.40);
      const scale = Math.max(0.42, Math.min(0.66, targetSize / sculptureDiameter));
      baseY = visH * 0.22;
      heroGroup.position.set(0, baseY, zOffset);
      heroGroup.scale.setScalar(scale);
    } else if (w <= 900) {
      const targetSize = Math.min(visW * 0.62, visH * 0.42);
      const scale = Math.max(0.54, Math.min(0.80, targetSize / sculptureDiameter));
      baseY = visH * 0.19;
      heroGroup.position.set(0, baseY, zOffset);
      heroGroup.scale.setScalar(scale);
    } else {
      const targetSize = Math.min(visW * 0.46, visH * 0.84);
      const scale = Math.max(0.78, Math.min(1.12, targetSize / sculptureDiameter));
      baseY = 0.08;
      heroGroup.position.set(Math.min(2.75, visW * 0.25), baseY, zOffset);
      heroGroup.scale.setScalar(scale);
    }
  };
  layoutGroup();
  scene.add(heroGroup);

  // =========================================================================
  // 1. PROCEDURAL STUDIO SOFTBOX ENVIRONMENT (Apple Pro / Linear Reflection Look)
  // =========================================================================
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  function buildStudioEnvTexture(tCfg) {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(tCfg.coreDark);

    const addStrip = (w, h, x, y, z, color, intensity = 1.0, lookOrigin = true) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(color).multiplyScalar(intensity),
          side: THREE.DoubleSide
        })
      );
      m.position.set(x, y, z);
      if (lookOrigin) m.lookAt(0, 0, 0);
      envScene.add(m);
    };

    // High-contrast architectural softbox strips for crisp liquid-metal specular bands
    addStrip(14, 2.2, 0, 7.5, 2.5, tCfg.rimA, 2.6);
    addStrip(2.0, 12, -8.0, 1.5, 3.0, tCfg.rimA, 2.2);
    addStrip(2.6, 11, 8.5, -0.5, 2.0, tCfg.rimB, 2.0);
    addStrip(16, 1.8, 0, -7.2, 1.8, tCfg.rimC, 1.6);
    addStrip(9, 4.2, -3.5, 3.0, -7.5, tCfg.accent, 1.5);
    addStrip(3.2, 6.0, 5.0, -2.5, -6.5, tCfg.rimB, 1.8);

    const rt = pmrem.fromScene(envScene, 0.025);
    envScene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    return rt;
  }

  let envRT = buildStudioEnvTexture(cfg0);
  scene.environment = envRT.texture;

  // Crisp studio lighting rig
  const keyLight = new THREE.DirectionalLight(cfg0.rimA, 2.4);
  keyLight.position.set(-4.5, 6.5, 5.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(cfg0.accent, 2.0);
  rimLight.position.set(5.5, 2.0, -4.5);
  scene.add(rimLight);

  const bounceLight = new THREE.HemisphereLight(cfg0.rimB, cfg0.coreDark, 0.65);
  scene.add(bounceLight);

  // =========================================================================
  // 2. LIQUID CHROME SCULPTURE (Custom GLSL Vertex + Chromatic Fresnel Shader)
  // =========================================================================
  const chromeUniforms = {
    uTime: { value: 0 },
    uCoreDark: { value: new THREE.Color(cfg0.coreDark) },
    uRimA: { value: new THREE.Color(cfg0.rimA) },
    uRimB: { value: new THREE.Color(cfg0.rimB) },
    uAccent: { value: new THREE.Color(cfg0.accent) },
    uDispersion: { value: cfg0.dispersion },
    uPointer: { value: new THREE.Vector2(0, 0) }
  };

  // Sculpted high-resolution liquid-metal torus knot
  const liquidGeo = new THREE.TorusKnotGeometry(1.42, 0.44, isMobile ? 112 : 240, isMobile ? 24 : 48, 2, 3);
  const liquidMat = new THREE.ShaderMaterial({
    uniforms: chromeUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uPointer;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vRipple;

      float wave(vec3 p, float t) {
        return sin(p.x * 2.4 + t * 0.9) * cos(p.y * 2.1 - t * 0.7) * 0.065
             + sin(p.z * 3.1 + t * 1.15) * 0.042
             + sin((p.x + p.y) * 1.8 - t * 0.6) * 0.032;
      }

      void main() {
        vec3 p = position;
        vec3 n = normalize(normal);
        float w = wave(p, uTime);
        float mousePull = dot(normalize(p.xy + vec2(0.0001)), normalize(uPointer + vec2(0.0001))) * length(uPointer) * 0.045;
        vec3 displaced = p + n * (w + mousePull);

        // Approximate perturbed normal via finite differences for silky liquid reflections
        float eps = 0.02;
        vec3 tx = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
        vec3 ty = normalize(cross(n, tx));
        float wx = wave(p + tx * eps, uTime) - w;
        float wy = wave(p + ty * eps, uTime) - w;
        vec3 pn = normalize(n - tx * (wx / eps) * 0.85 - ty * (wy / eps) * 0.85);

        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * pn);
        vRipple = w;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreDark;
      uniform vec3 uRimA;
      uniform vec3 uRimB;
      uniform vec3 uAccent;
      uniform float uDispersion;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vRipple;

      // Crisp procedural architectural studio reflection bands
      vec3 studioEnv(vec3 R) {
        float y = R.y;
        vec3 col = mix(uCoreDark * 0.92, uRimB * 0.24, smoothstep(-0.7, 0.65, y));

        // Overhead key softbox strip
        float topStrip = smoothstep(0.66, 0.94, R.y) * smoothstep(-0.8, 0.6, R.z);
        col += uRimA * topStrip * 1.38;

        // Sharp vertical left specular blade
        float leftBlade = exp(-pow(max(abs(R.x + 0.72), 0.0001) * 7.2, 2.0)) * smoothstep(-0.6, 0.5, R.y + 0.2);
        col += uRimA * leftBlade * 1.25;

        // Secondary cool/accent right ribbon
        float rightBlade = exp(-pow(max(abs(R.x - 0.68), 0.0001) * 5.6, 2.0)) * smoothstep(-0.8, 0.4, R.z + 0.3);
        col += mix(uRimB, uAccent, 0.55) * rightBlade * 1.10;

        // Thin razor horizon light band (classic liquid-mercury look)
        float horizon = exp(-pow(max(abs(R.y + 0.08), 0.0001) * 18.0, 2.0));
        col += uRimA * horizon * 0.82;

        // Lower soft fill
        float lowFill = smoothstep(-0.25, -0.88, R.y);
        col += uRimB * lowFill * 0.16;
        return col;
      }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);
        float NoV = max(dot(N, V), 0.0001);
        float fresnel = pow(max(1.0 - NoV, 0.0001), 3.2);

        // Subtle physical chromatic dispersion at grazing angles
        vec3 baseRef = studioEnv(R);
        vec3 rRef = studioEnv(normalize(R + N * (0.045 * uDispersion)));
        vec3 bRef = studioEnv(normalize(R - N * (0.045 * uDispersion)));
        vec3 refCol = vec3(rRef.r, baseRef.g, bRef.b);

        // Deep obsidian core blended seamlessly into mirror-chrome specular edges
        vec3 col = mix(uCoreDark * 0.55 + baseRef * 0.48, refCol * 1.16, clamp(fresnel * 0.92 + 0.14, 0.0, 1.0));
        col += uAccent * fresnel * (0.28 + 0.22 * smoothstep(-0.04, 0.08, vRipple));

        gl_FragColor = vec4(clamp(col, 0.0, 2.6), 1.0);
      }
    `
  });

  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  heroGroup.add(liquidMesh);

  // =========================================================================
  // 3. ARCHITECTURAL OBSIDIAN MONOLITH RING & PRECISION ORBITAL TICKS
  // =========================================================================
  const monolithMat = new THREE.MeshPhysicalMaterial({
    color: cfg0.monolithColor,
    roughness: cfg0.monolithRough,
    metalness: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.55
  });

  const outerRingGeo = new THREE.TorusGeometry(2.38, 0.036, 16, 140);
  const outerRing = new THREE.Mesh(outerRingGeo, monolithMat);
  outerRing.rotation.set(0.52, -0.34, 0.18);
  heroGroup.add(outerRing);

  const innerRingGeo = new THREE.TorusGeometry(2.62, 0.012, 10, 160);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: cfg0.accent,
    transparent: true,
    opacity: cfg0.ringOpacity
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.rotation.set(-0.42, 0.58, -0.14);
  heroGroup.add(innerRing);

  // Subtle vertical razor-thin obsidian monolith slab framing the sculpture
  const slabGeo = new THREE.BoxGeometry(0.055, 5.2, 0.42);
  const slabMesh = new THREE.Mesh(slabGeo, monolithMat);
  slabMesh.position.set(1.98, 0.0, -1.15);
  slabMesh.rotation.set(0.04, -0.45, 0.08);
  heroGroup.add(slabMesh);

  // =========================================================================
  // 4. THEME SYNC (`themechange` + `MutationObserver` on data-theme)
  // =========================================================================
  function applyTheme(nextTheme, instant = false) {
    const t = normalizeTheme(nextTheme);
    activeTheme = t;
    const c = THEMES[t];
    const dur = instant || reduceMotion ? 0 : 0.75;

    const tweenCol = (col, hex) => {
      const dest = new THREE.Color(hex);
      if (!dur || !window.gsap) col.copy(dest);
      else window.gsap.to(col, { r: dest.r, g: dest.g, b: dest.b, duration: dur, ease: 'power2.out' });
    };
    const tweenVal = (obj, k, v) => {
      if (!dur || !window.gsap) obj[k] = v;
      else window.gsap.to(obj, { [k]: v, duration: dur, ease: 'power2.out' });
    };

    tweenCol(chromeUniforms.uCoreDark.value, c.coreDark);
    tweenCol(chromeUniforms.uRimA.value, c.rimA);
    tweenCol(chromeUniforms.uRimB.value, c.rimB);
    tweenCol(chromeUniforms.uAccent.value, c.accent);
    tweenVal(chromeUniforms.uDispersion, 'value', c.dispersion);

    tweenCol(monolithMat.color, c.monolithColor);
    tweenVal(monolithMat, 'roughness', c.monolithRough);
    tweenCol(innerRingMat.color, c.accent);
    tweenVal(innerRingMat, 'opacity', c.ringOpacity);

    tweenCol(keyLight.color, c.rimA);
    tweenCol(rimLight.color, c.accent);
    tweenCol(bounceLight.color, c.rimB);
    tweenCol(bounceLight.groundColor, c.coreDark);
    tweenVal(renderer, 'toneMappingExposure', c.exposure);

    const nextRT = buildStudioEnvTexture(c);
    if (envRT) envRT.dispose();
    envRT = nextRT;
    scene.environment = envRT.texture;
  }

  const onThemeChange = (e) => {
    const t = e && e.detail && e.detail.theme ? e.detail.theme : document.documentElement.getAttribute('data-theme');
    applyTheme(t, false);
  };
  window.addEventListener('themechange', onThemeChange);

  const themeObserver = new MutationObserver(() => {
    const next = normalizeTheme(document.documentElement.getAttribute('data-theme'));
    if (next !== activeTheme) applyTheme(next, false);
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // =========================================================================
  // 5. POINTER RESPONSE, HERO-ONLY SCROLL FADE & LOOP
  // =========================================================================
  const heroEl = document.getElementById('hero');
  const profileEl = document.getElementById('profile');
  let ptrX = 0, ptrY = 0, targetPtrX = 0, targetPtrY = 0;
  let scrollT = 0, targetScrollT = 0;
  let canvasOpacity = 1, targetCanvasOpacity = 1;
  let revealed = false;

  const smoothstep01 = (x) => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };

  const onPointerMove = (e) => {
    if (reduceMotion) return;
    targetPtrX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    targetPtrY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const updateScroll = () => {
    const heroH = Math.max(window.innerHeight, heroEl ? heroEl.offsetHeight : window.innerHeight);
    const y = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const isNarrow = window.innerWidth <= 640;
    const fadeStart = heroH * 0.05;
    const fadeEnd = heroH * (isNarrow ? 0.44 : 0.52);
    targetScrollT = Math.max(0, Math.min(1, y / Math.max(1, fadeEnd)));
    targetCanvasOpacity = 1 - smoothstep01((y - fadeStart) / Math.max(1, fadeEnd - fadeStart));
    if (reduceMotion || isPaused || !rafId) {
      scrollT = targetScrollT;
      canvasOpacity = targetCanvasOpacity;
      if (revealed) {
        renderer.domElement.style.opacity = canvasOpacity.toFixed(3);
        renderer.domElement.style.visibility = canvasOpacity <= 0.001 ? 'hidden' : 'visible';
        if (canvasOpacity > 0.001) renderFrame(0);
      }
    }
  };
  window.addEventListener('scroll', updateScroll, { passive: true });
  if (window.lenis && typeof window.lenis.on === 'function') {
    window.lenis.on('scroll', updateScroll);
  }
  updateScroll();
  canvasOpacity = targetCanvasOpacity;

  const onResize = () => {
    const { w, h } = getSize();
    camera.aspect = w / h;
    camera.position.z = w <= 900 ? 10.6 : 8.6;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    layoutGroup();
    updateScroll();
  };
  window.addEventListener('resize', onResize, { passive: true });

  let rafId = null;
  let lastT = performance.now();
  let elapsed = 0;
  let isPaused = false;

  function renderFrame(dt) {
    elapsed += dt;
    ptrX += (targetPtrX - ptrX) * Math.min(1, dt * 3.8);
    ptrY += (targetPtrY - ptrY) * Math.min(1, dt * 3.8);
    scrollT += (targetScrollT - scrollT) * Math.min(1, dt * 5.2);
    canvasOpacity += (targetCanvasOpacity - canvasOpacity) * Math.min(1, dt * 9.0);
    if (targetCanvasOpacity <= 0.001 && canvasOpacity < 0.015) canvasOpacity = 0;

    if (revealed) {
      renderer.domElement.style.opacity = canvasOpacity.toFixed(3);
      renderer.domElement.style.visibility = canvasOpacity <= 0.001 ? 'hidden' : 'visible';
    }

    // Zero GPU work once smoothly melted into the plain luxury gradient below #profile
    if (revealed && canvasOpacity <= 0.001 && targetCanvasOpacity <= 0.001) {
      return;
    }

    chromeUniforms.uTime.value = elapsed;
    chromeUniforms.uPointer.value.set(ptrX, -ptrY);

    // Sleek zero-gravity sculptural motion + subtle scroll rotation/drift
    liquidMesh.rotation.x = elapsed * 0.14 + ptrY * 0.24 + scrollT * 0.55;
    liquidMesh.rotation.y = elapsed * 0.20 + ptrX * 0.34 + scrollT * 0.85;
    liquidMesh.rotation.z = Math.sin(elapsed * 0.16) * 0.12;

    outerRing.rotation.y = -0.34 - elapsed * 0.11 + ptrX * 0.18 + scrollT * 0.38;
    outerRing.rotation.x = 0.52 + Math.sin(elapsed * 0.12) * 0.08 + ptrY * 0.14;

    innerRing.rotation.y = 0.58 + elapsed * 0.16 - ptrX * 0.12;
    innerRing.rotation.z = -0.14 + elapsed * 0.05;

    slabMesh.position.y = Math.sin(elapsed * 0.32) * 0.14 - scrollT * 0.45;
    heroGroup.position.y = baseY + Math.sin(elapsed * 0.42) * 0.09 - scrollT * (window.innerWidth <= 640 ? 0.35 : 0.72);

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (isPaused) return;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    renderFrame(dt);
    rafId = requestAnimationFrame(loop);
  }

  const onVisChange = () => {
    isPaused = document.hidden;
    if (!isPaused && !reduceMotion && !rafId) {
      lastT = performance.now();
      rafId = requestAnimationFrame(loop);
    } else if (isPaused && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
  document.addEventListener('visibilitychange', onVisChange);

  renderFrame(0.016);
  requestAnimationFrame(() => {
    revealed = true;
    renderer.domElement.style.transition = 'none';
    renderer.domElement.style.opacity = targetCanvasOpacity.toFixed(3);
    renderer.domElement.style.visibility = targetCanvasOpacity <= 0.001 ? 'hidden' : 'visible';
  });
  if (!reduceMotion) {
    rafId = requestAnimationFrame(loop);
  }

  window.__disposeMonolith = () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('themechange', onThemeChange);
    themeObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('scroll', updateScroll);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisChange);
    if (envRT) envRT.dispose();
    pmrem.dispose();
    [liquidGeo, outerRingGeo, innerRingGeo, slabGeo].forEach((g) => g.dispose());
    [liquidMat, monolithMat, innerRingMat].forEach((m) => m.dispose());
    renderer.dispose();
    if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
  };
  } // end bootScene

  const safeBootScene = () => {
    try {
      bootScene();
    } catch (err) {
      console.warn('[Monolith] Scene boot failed:', err);
      triggerNoWebglNotice();
    }
  };

  const startAfterLoad = () => {
    setTimeout(() => {
      if ('requestIdleCallback' in window) {
        requestIdleCallback(safeBootScene, { timeout: 600 });
      } else {
        safeBootScene();
      }
    }, 1350);
  };

  if (document.readyState === 'complete') {
    startAfterLoad();
  } else {
    window.addEventListener('load', startAfterLoad, { once: true });
  }
})();
