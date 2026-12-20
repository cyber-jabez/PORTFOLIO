/**
 * christmas.js — Local Christmas Theme Enhancement Layer
 * Adds festive Grainient shader colors, subtle hardware-accelerated snowfall,
 * and a delicate header micro-LED garland. Self-contained and easy to revert.
 */
(function () {
  'use strict';

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const XMAS_DARK_GRAINIENT = {
    colors: ['#030806', '#061510', '#0f2b22', '#1f4739', '#3f3021', '#c2984e'],
    lightMode: false
  };

  const XMAS_LIGHT_GRAINIENT = {
    colors: ['#eff4f1', '#dfe9e3', '#c1d4c9', '#8eada0', '#4f7062', '#1e352b'],
    lightMode: false
  };

  function getXmasGrainientConfig(theme) {
    if (theme === 'purple') {
      return {
        colors: ['#04070d', '#0c1322', '#142c2a', '#263a47', '#42525e', '#7fb9bf'],
        lightMode: false
      };
    }
    return theme === 'light' ? XMAS_LIGHT_GRAINIENT : XMAS_DARK_GRAINIENT;
  }

  function syncXmasHeroShader(theme) {
    const inst = window.heroGrainientInstance;
    if (inst && typeof inst.update === 'function') {
      const cfg = getXmasGrainientConfig(theme || document.documentElement.getAttribute('data-theme') || 'dark');
      inst.update({
        colors: cfg.colors,
        lightMode: cfg.lightMode
      });
    }
  }

  // Sync shader on initial load (wait briefly for main.js initHeroGrainient)
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => syncXmasHeroShader(), 60);
    setTimeout(() => syncXmasHeroShader(), 400);
  });

  // Override shader colors whenever theme changes
  window.addEventListener('themechange', (e) => {
    const nextTheme = e.detail && e.detail.theme ? e.detail.theme : document.documentElement.getAttribute('data-theme');
    setTimeout(() => syncXmasHeroShader(nextTheme), 20);
  });

  // Keep --header-h synced so the micro-LED garland always sits flush below <header>
  function syncHeaderHeight() {
    const header = document.querySelector('header');
    if (header) {
      const h = Math.round(header.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--header-h', `${h}px`);
    }
  }

  // 1. Minimal Micro-LED Garland under Header
  function initLightsBar() {
    if (document.getElementById('xmasLightsBar')) return;
    syncHeaderHeight();
    const bar = document.createElement('div');
    bar.id = 'xmasLightsBar';
    bar.className = 'xmas-lights-bar';
    bar.setAttribute('aria-hidden', 'true');

    function populateBulbs() {
      const desired = window.innerWidth < 640 ? 18 : 36;
      if (bar.children.length === desired) return;
      bar.innerHTML = '';
      for (let i = 0; i < desired; i++) {
        const bulb = document.createElement('span');
        bulb.className = 'xmas-bulb';
        bar.appendChild(bulb);
      }
    }
    populateBulbs();
    document.body.appendChild(bar);

    const header = document.querySelector('header');
    if (header && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncHeaderHeight);
      ro.observe(header);
    }
    window.addEventListener('resize', () => {
      syncHeaderHeight();
      populateBulbs();
    });
  }

  // 2. Subtle Falling Snowfall Canvas
  function initSnowfall() {
    if (REDUCED_MOTION || document.getElementById('christmasSnowCanvas')) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'christmasSnowCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakeCount = width < 640 ? 32 : 64;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 0.8,
      vy: Math.random() * 0.75 + 0.35,
      vx: Math.random() * 0.4 - 0.2,
      alpha: Math.random() * 0.45 + 0.25,
      phase: Math.random() * Math.PI * 2
    }));

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
      }, 150);
    });

    let rafId = null;
    function renderSnow() {
      ctx.clearRect(0, 0, width, height);
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const baseColor = isLight ? '255, 255, 255' : '248, 250, 252';

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += 0.012;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.phase) * 0.28;

        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${baseColor}, ${isLight ? Math.min(0.85, f.alpha + 0.28) : f.alpha})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(renderSnow);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && !rafId) {
        renderSnow();
      }
    });

    renderSnow();
  }

  // 3. Sculpted 3D Spinning Christmas Tree on Hero Right Side (skip when Floating Universe hero is active)
  function initHeroChristmasTree() {
    const hero = document.getElementById('hero');
    if (!hero || document.getElementById('floatingUniverseMount') || document.getElementById('xmasHeroTreeWrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'xmasHeroTreeWrap';
    wrap.setAttribute('aria-hidden', 'true');

    const canvas = document.createElement('canvas');
    canvas.id = 'xmasHeroTreeCanvas';
    wrap.appendChild(canvas);
    hero.appendChild(wrap);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;

    function resizeTreeCanvas() {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(200, Math.floor(rect.width));
      height = Math.max(260, Math.floor(rect.height));
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeTreeCanvas();

    // 6 sculpted overlapping evergreen bough tiers (bottom to top)
    const tiers = [
      { topY: 0.16, botY: 0.40, topR: 0.18, botR: 0.43, scallops: 11 },
      { topY: 0.02, botY: 0.25, topR: 0.14, botR: 0.37, scallops: 10 },
      { topY: -0.11, botY: 0.11, topR: 0.10, botR: 0.31, scallops: 9 },
      { topY: -0.23, botY: -0.02, topR: 0.07, botR: 0.25, scallops: 8 },
      { topY: -0.34, botY: -0.14, topR: 0.04, botR: 0.19, scallops: 7 },
      { topY: -0.45, botY: -0.25, topR: 0.0, botR: 0.13, scallops: 6 }
    ];

    // Precompute ornaments & warm fairy lights mounted in 3D on the tree surface
    const baubles = [];
    const baublePalettes = [
      { base: '#DC2626', dark: '#7F1D1D', hi: '#FCA5A5' }, // Ruby Crimson
      { base: '#F59E0B', dark: '#92400E', hi: '#FEF3C7' }, // Champagne Gold
      { base: '#10B981', dark: '#064E3B', hi: '#A7F3D0' }, // Emerald Glass
      { base: '#E2E8F0', dark: '#475569', hi: '#FFFFFF' }  // Frosted Silver
    ];
    for (let i = 0; i < 34; i++) {
      const t = 0.16 + (i / 34) * 0.80;
      const angle = i * 2.39996;
      const r = t * 0.405 + 0.01;
      baubles.push({
        x: Math.cos(angle) * r,
        y: -0.42 + t * 0.81,
        z: Math.sin(angle) * r,
        r: 0.017 + (i % 3) * 0.004,
        palette: baublePalettes[i % baublePalettes.length]
      });
    }

    const fairyLights = [];
    for (let i = 0; i < 42; i++) {
      const t = 0.10 + (i / 42) * 0.87;
      const angle = i * 1.9 + 0.7;
      const r = t * 0.415;
      fairyLights.push({
        x: Math.cos(angle) * r,
        y: -0.43 + t * 0.82,
        z: Math.sin(angle) * r,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#FEF08A' : (i % 3 === 1 ? '#FDE68A' : '#FCA5A5')
      });
    }

    let rotY = 0.35;
    let isHeroVisible = true;
    let rafId = null;

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isHeroVisible = entry.isIntersecting;
            if (isHeroVisible && !document.hidden && !rafId && !REDUCED_MOTION) {
              drawTree();
            }
          });
        },
        { threshold: 0.02 }
      );
      io.observe(hero);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && isHeroVisible && !rafId && !REDUCED_MOTION) {
        drawTree();
      }
    });

    window.addEventListener('resize', resizeTreeCanvas);

    function drawFacetedStar(cx, cy, outerR, innerR, rot) {
      ctx.save();
      ctx.translate(cx, cy);

      // Soft warm ambient halo
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, outerR * 2.4);
      halo.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
      halo.addColorStop(0.4, 'rgba(245, 158, 11, 0.25)');
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // 4 subtle diagonal light rays
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4 + rot * 0.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * outerR * 1.6, Math.sin(a) * outerR * 1.6);
        ctx.lineTo(-Math.cos(a) * outerR * 1.6, -Math.sin(a) * outerR * 1.6);
        ctx.stroke();
      }

      // 3D faceted 5-point star
      const squash = 0.72 + 0.28 * Math.abs(Math.cos(rot));
      ctx.scale(squash, 1);
      for (let i = 0; i < 5; i++) {
        const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const aMid = a1 + Math.PI / 5;
        const px = Math.cos(a1) * outerR;
        const py = Math.sin(a1) * outerR;
        const mx1 = Math.cos(aMid) * innerR;
        const my1 = Math.sin(aMid) * innerR;
        const mx0 = Math.cos(a1 - Math.PI / 5) * innerR;
        const my0 = Math.sin(a1 - Math.PI / 5) * innerR;

        // Left facet
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(mx0, my0);
        ctx.lineTo(px, py);
        ctx.closePath();
        ctx.fillStyle = '#FEF3C7';
        ctx.fill();

        // Right facet (warmer gold shade)
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(px, py);
        ctx.lineTo(mx1, my1);
        ctx.closePath();
        ctx.fillStyle = '#F59E0B';
        ctx.fill();
      }
      ctx.restore();
    }

    function drawGiftBox(cx, cy, w, h, boxColor, darkColor, ribbonColor) {
      ctx.save();
      // Box body
      const grad = ctx.createLinearGradient(cx - w / 2, cy - h, cx + w / 2, cy);
      grad.addColorStop(0, boxColor);
      grad.addColorStop(1, darkColor);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, cy - h, w, h, 4);
      ctx.fill();

      // Satin vertical & horizontal ribbon
      ctx.fillStyle = ribbonColor;
      ctx.fillRect(cx - w * 0.1, cy - h, w * 0.2, h);
      ctx.fillRect(cx - w / 2, cy - h * 0.58, w, h * 0.16);

      // Ribbon bow loops on top
      ctx.strokeStyle = ribbonColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.16, cy - h - 3, w * 0.14, 4, -0.35, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.16, cy - h - 3, w * 0.14, 4, 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function drawGarlandPass(cx, cy, scale, rot, isFrontPass) {
      const steps = 160;
      const turns = 4.5;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      let drawing = false;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const angle = t * Math.PI * 2 * turns + rot;
        const z = Math.sin(angle);
        const visible = isFrontPass ? z >= -0.08 : z < -0.08;

        const r = (0.04 + t * 0.39) * scale;
        const px = cx + Math.cos(angle) * r;
        const py = cy + (-0.42 + t * 0.81) * scale + Math.sin(angle) * 0.03 * scale;

        if (visible) {
          if (!drawing) {
            ctx.beginPath();
            ctx.moveTo(px, py);
            drawing = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else if (drawing) {
          ctx.strokeStyle = isFrontPass ? '#FDE68A' : 'rgba(180, 83, 9, 0.45)';
          ctx.lineWidth = isFrontPass ? 3.2 : 2.0;
          if (isFrontPass) {
            ctx.shadowColor = '#F59E0B';
            ctx.shadowBlur = 12;
          }
          ctx.stroke();
          drawing = false;
        }
      }
      if (drawing) {
        ctx.strokeStyle = isFrontPass ? '#FDE68A' : 'rgba(180, 83, 9, 0.45)';
        ctx.lineWidth = isFrontPass ? 3.2 : 2.0;
        if (isFrontPass) {
          ctx.shadowColor = '#F59E0B';
          ctx.shadowBlur = 12;
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawTree() {
      if (!isHeroVisible || document.hidden) {
        rafId = null;
        return;
      }

      ctx.clearRect(0, 0, width, height);
      if (!REDUCED_MOTION) rotY += 0.01;

      const scale = Math.min(width, height * 0.9) * 0.88;
      const cx = width * 0.56;
      const cy = height * 0.55;

      // 1. Soft warm ground reflection
      const baseY = cy + 0.49 * scale;
      const floorGrad = ctx.createRadialGradient(cx, baseY, 6, cx, baseY, scale * 0.44);
      floorGrad.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
      floorGrad.addColorStop(0.55, 'rgba(6, 78, 59, 0.16)');
      floorGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.ellipse(cx, baseY, scale * 0.44, scale * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Sculpted 3D Wooden Trunk
      const trunkW = scale * 0.085;
      const trunkH = scale * 0.12;
      const trunkGrad = ctx.createLinearGradient(cx - trunkW / 2, 0, cx + trunkW / 2, 0);
      trunkGrad.addColorStop(0, '#451A03');
      trunkGrad.addColorStop(0.4, '#92400E');
      trunkGrad.addColorStop(0.85, '#78350F');
      trunkGrad.addColorStop(1, '#290F02');
      ctx.fillStyle = trunkGrad;
      ctx.fillRect(cx - trunkW / 2, cy + 0.37 * scale, trunkW, trunkH);

      // 3. Back-pass golden garland (behind boughs)
      drawGarlandPass(cx, cy, scale, rotY, false);

      // 4. Sculpted 6-Tier Evergreen Pine Boughs (smooth 3D-shaded cones with scalloped frost rims)
      for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
        const tier = tiers[tIdx];
        const topY = cy + tier.topY * scale;
        const botY = cy + tier.botY * scale;
        const topW = tier.topR * scale;
        const botW = tier.botR * scale;

        // Cast shadow under each bough tier onto the tier below
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - topW, topY);
        ctx.lineTo(cx + topW, topY);
        ctx.lineTo(cx + botW, botY);

        // Rotating scalloped bottom edge for realistic spinning 3D boughs
        const segs = 36;
        for (let s = segs; s >= 0; s--) {
          const frac = s / segs; // 1 (right) -> 0 (left)
          const angle = (frac - 0.5) * Math.PI + rotY;
          const scallop = Math.sin(angle * tier.scallops * 0.65) * 0.012 * scale;
          const curveY = Math.cos((frac - 0.5) * Math.PI) * 0.025 * scale;
          const sx = cx + (frac - 0.5) * 2 * botW;
          const sy = botY + curveY + scallop;
          ctx.lineTo(sx, sy);
        }
        ctx.closePath();

        // Rich 3D directional lighting (lit emerald on left-front, deep midnight pine on right-back)
        const boughGrad = ctx.createLinearGradient(cx - botW, topY, cx + botW, botY);
        boughGrad.addColorStop(0, '#047857');
        boughGrad.addColorStop(0.38, '#10B981');
        boughGrad.addColorStop(0.72, '#065F46');
        boughGrad.addColorStop(1, '#022C22');
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = boughGrad;
        ctx.fill();

        // Delicate frosted snow-silver rim along the bottom edge of each bough
        ctx.strokeStyle = 'rgba(236, 253, 245, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Front-pass glowing champagne-gold ribbon garland
      drawGarlandPass(cx, cy, scale, rotY, true);

      // 6. Front-visible Fairy Lights & Glossy 3D Glass Baubles
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);

      // Fairy lights
      for (let i = 0; i < fairyLights.length; i++) {
        const fl = fairyLights[i];
        const x1 = fl.x * cosY - fl.z * sinY;
        const z1 = fl.x * sinY + fl.z * cosY;
        if (z1 < -0.05) continue; // Occluded behind tree

        fl.phase += 0.05;
        const twinkle = 0.55 + 0.45 * Math.sin(fl.phase);
        const sx = cx + x1 * scale;
        const sy = cy + fl.y * scale + z1 * 0.04 * scale;

        ctx.save();
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = fl.color;
        ctx.shadowColor = fl.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glossy 3D Glass Baubles (sorted front-most)
      const visibleBaubles = [];
      for (let i = 0; i < baubles.length; i++) {
        const b = baubles[i];
        const x1 = b.x * cosY - b.z * sinY;
        const z1 = b.x * sinY + b.z * cosY;
        if (z1 >= -0.04) {
          visibleBaubles.push({ b, x1, z1 });
        }
      }
      visibleBaubles.sort((a, b) => a.z1 - b.z1);

      for (let i = 0; i < visibleBaubles.length; i++) {
        const { b, x1, z1 } = visibleBaubles[i];
        const sx = cx + x1 * scale;
        const sy = cy + b.y * scale + z1 * 0.04 * scale;
        const rad = b.r * scale * (0.9 + z1 * 0.25);

        ctx.save();
        // Gold cap
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(sx - rad * 0.28, sy - rad - 2, rad * 0.56, 3);

        // 3D sphere gradient
        const sph = ctx.createRadialGradient(
          sx - rad * 0.32,
          sy - rad * 0.32,
          rad * 0.1,
          sx,
          sy,
          rad
        );
        sph.addColorStop(0, b.palette.hi);
        sph.addColorStop(0.35, b.palette.base);
        sph.addColorStop(1, b.palette.dark);

        ctx.shadowColor = b.palette.base;
        ctx.shadowBlur = 8;
        ctx.fillStyle = sph;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. Grounded Wrapped Gift Boxes at Base
      drawGiftBox(cx - scale * 0.14, baseY - 2, scale * 0.11, scale * 0.085, '#EF4444', '#7F1D1D', '#FDE68A');
      drawGiftBox(cx + scale * 0.13, baseY - 1, scale * 0.12, scale * 0.075, '#10B981', '#064E3B', '#EF4444');
      drawGiftBox(cx - scale * 0.01, baseY + 3, scale * 0.095, scale * 0.065, '#F59E0B', '#92400E', '#FFFFFF');

      // 8. Faceted 3D Champagne Gold Star Topper
      drawFacetedStar(cx, cy - 0.48 * scale, scale * 0.072, scale * 0.028, rotY);

      if (!REDUCED_MOTION) {
        rafId = requestAnimationFrame(drawTree);
      }
    }

    drawTree();
  }

  window.addEventListener('DOMContentLoaded', () => {
    if (!REDUCED_MOTION) {
      initLightsBar();
      initSnowfall();
    }
    initHeroChristmasTree();
  });
})();
