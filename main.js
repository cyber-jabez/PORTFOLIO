gsap.registerPlugin(ScrollTrigger);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============ Lenis Smooth Scroll Setup (Natural Momentum & Friction) ============ */
let lenis = null;
if (!reduceMotion && typeof Lenis !== 'undefined') {
  lenis = new Lenis({
    lerp: 0.04, // Balanced heavy inertia
    wheelMultiplier: 0.72, // Slightly faster mouse wheel response while keeping weight
    touchMultiplier: 0.85,
    smoothWheel: true,
    syncTouch: false,
    infinite: false,
    autoResize: true,
    // Controlled speed cap per wheel/trackpad event
    virtualScroll: (e) => {
      const MAX_IMPULSE = 72;
      if (e.deltaY > MAX_IMPULSE) e.deltaY = MAX_IMPULSE;
      else if (e.deltaY < -MAX_IMPULSE) e.deltaY = -MAX_IMPULSE;
      return true;
    }
  });

  lenis.on('scroll', ScrollTrigger.update);

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);
  window.lenis = lenis;
}

/* Helper to smooth scroll to an element or position */
function scrollToSection(target, offset = 0) {
  if (lenis) {
    lenis.scrollTo(target, {
      offset: offset,
      duration: 1.7,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
    });
  } else {
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: reduceMotion ? 'auto' : 'smooth' });
    } else {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el) {
        const y = el.getBoundingClientRect().top + window.pageYOffset + offset;
        window.scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }
  }
}

/* ============ Text splitting for line/word reveals ============ */
function wrapLines(el) {
  const html = el.innerHTML;
  const parts = html.split(/<br\s*\/?>/i);
  el.innerHTML = parts.map(p => `<span class="line"><span>${p.trim()}</span></span>`).join('');
}

function initTextSplit() {
  document.querySelectorAll('[data-split-lines]').forEach(wrapLines);
  gsap.set('.chapter-title .line span', {
    yPercent: 110
  });
  gsap.set('.hero-name .word-mask span', {
    yPercent: 0,
    opacity: 1,
    rotateX: 0
  });
}
initTextSplit();

/* ============ Hero entrance animation ============ */
let hasPageIntroRun = false;

function pageIntro() {
  if (hasPageIntroRun) return;
  hasPageIntroRun = true;

  if (reduceMotion) {
    gsap.set(['header', '#hero .eyebrow', '.hero-name .word-mask span', '#hero .hero-role', '.hero-actions .btn', '.scroll-cue'], {
      opacity: 1,
      y: 0,
      yPercent: 0,
      rotateX: 0,
      clearProps: 'transform'
    });
    return;
  }

  const tl = gsap.timeline({ delay: 0.04, defaults: { force3D: true, overwrite: 'auto' } });
  tl.fromTo('header',
    { y: -16, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.65, ease: 'power2.out' },
    0
  );

  document.querySelectorAll('#hero .eyebrow').forEach(el => {
    tl.fromTo(el,
      { y: 12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: 'power2.out' },
      0.08
    );
  });

  // Hero name: GPU-composited smooth glide (no layout/paint jitter)
  tl.fromTo('.hero-name .word-mask span',
    { y: 18 },
    { y: 0, opacity: 1, duration: 0.78, ease: 'power2.out', stagger: 0.1 },
    0.12
  );

  tl.fromTo('#hero .hero-tagline',
    { y: 12, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.58, ease: 'power2.out' },
    0.34
  )
    .fromTo('#hero .hero-role',
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.58, ease: 'power2.out' },
      0.42
    )
    .fromTo('.hero-actions .btn',
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, stagger: 0.07, ease: 'power2.out' },
      0.5
    )
    .fromTo('.scroll-cue',
      { opacity: 0 },
      { opacity: 1, duration: 0.55, ease: 'power2.out' },
      0.66
    );
}

/* ============ Section 03: Horizontal Pinned Projects Reel ============ */
function initProjectsReel() {
  const projectsSection = document.getElementById('projects');
  const track = document.getElementById('projectsTrack');
  const fill = document.getElementById('projectsProgressFill');
  const ticks = document.querySelectorAll('.projects-ticks .tick');
  const viewport = document.querySelector('.projects-viewport');

  if (!projectsSection || !track) return;

  const isDesktop = window.innerWidth > 768;

  if (isDesktop && !reduceMotion) {
    // Calculates the exact horizontal translation needed so that the last card ends up centered in the viewport
    const getScrollAmount = () => {
      const panels = track.querySelectorAll('.project-panel');
      if (!panels.length) return track.scrollWidth - window.innerWidth;
      const lastPanel = panels[panels.length - 1];

      const viewportStyle = window.getComputedStyle(viewport);
      const paddingLeft = parseFloat(viewportStyle.paddingLeft) || 0;

      // Center of last panel relative to track
      const lastPanelCenter = lastPanel.offsetLeft + (lastPanel.offsetWidth / 2);
      const viewportCenter = window.innerWidth / 2;

      // Distance to bring lastPanelCenter to viewportCenter
      const distance = lastPanelCenter + paddingLeft - viewportCenter;
      return Math.max(0, distance);
    };

    // Calculate progress (0 to 1) to bring any specific panel to center
    const getPanelProgress = (index) => {
      const panels = track.querySelectorAll('.project-panel');
      if (!panels.length) return index / 3;
      if (index === 0) return 0;
      if (index === panels.length - 1) return 1;

      const totalDistance = getScrollAmount();
      if (totalDistance <= 0) return index / (panels.length - 1);

      const panel = panels[index];
      const viewportStyle = window.getComputedStyle(viewport);
      const paddingLeft = parseFloat(viewportStyle.paddingLeft) || 0;
      const panelCenter = panel.offsetLeft + (panel.offsetWidth / 2);
      const viewportCenter = window.innerWidth / 2;
      const panelDistance = panelCenter + paddingLeft - viewportCenter;

      return Math.max(0, Math.min(1, panelDistance / totalDistance));
    };

    const pinTween = gsap.to(track, {
      x: () => -getScrollAmount(),
      ease: 'none',
      scrollTrigger: {
        id: 'projectsPinTrigger',
        trigger: '#projects',
        pin: true,
        start: 'top top',
        end: () => `+=${Math.round(getScrollAmount() * 0.72)}`,
        scrub: 0.7, // Snappier horizontal reel travel synced with Lenis
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const p = self.progress;
          if (fill) fill.style.width = `${p * 100}%`;

          // Highlight the tick for whichever panel is closest to viewport center
          const panels = track.querySelectorAll('.project-panel');
          const viewportStyle = window.getComputedStyle(viewport);
          const paddingLeft = parseFloat(viewportStyle.paddingLeft) || 0;
          const viewportCenter = window.innerWidth / 2;
          const currentDistance = p * getScrollAmount();

          let closestIndex = 0;
          let minDiff = Infinity;

          panels.forEach((panel, i) => {
            const panelCenterInViewport = paddingLeft - currentDistance + panel.offsetLeft + (panel.offsetWidth / 2);
            const diff = Math.abs(panelCenterInViewport - viewportCenter);
            if (diff < minDiff) {
              minDiff = diff;
              closestIndex = i;
            }
          });

          ticks.forEach((tick, i) => {
            tick.classList.toggle('active', i === closestIndex);
          });
        }
      }
    });

    // Clicking tick markers jumps smoothly to that panel's centered position
    ticks.forEach((tick, i) => {
      tick.addEventListener('click', () => {
        const st = ScrollTrigger.getById('projectsPinTrigger');
        if (st) {
          const targetProgress = getPanelProgress(i);
          const target = st.start + (st.end - st.start) * targetProgress;
          scrollToSection(target, 0);
        }
      });
    });
  } else if (viewport) {
    // Mobile / touch fallback: CSS scroll-snap handles swipe; update indicator via scroll listener
    viewport.addEventListener('scroll', () => {
      const max = viewport.scrollWidth - viewport.clientWidth;
      const p = max > 0 ? viewport.scrollLeft / max : 0;
      if (fill) fill.style.width = `${p * 100}%`;
      const panelCount = document.querySelectorAll('.project-panel').length || 1;
      const activeIndex = Math.min(panelCount - 1, Math.round(p * (panelCount - 1)));
      ticks.forEach((tick, i) => {
        tick.classList.toggle('active', i === activeIndex);
      });
    }, { passive: true });

    ticks.forEach((tick, i) => {
      tick.addEventListener('click', () => {
        const panels = document.querySelectorAll('.project-panel');
        if (panels[i]) {
          panels[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      });
    });
  }
}

/* ============ Desktop: Natural Section Animations & Transitions ============ */
function initSectionPinning() {
  if (reduceMotion) {
    initProjectsReel();
    initMobileSectionAnimations();
    return;
  }

  // Chapter header reveals on approach
  gsap.utils.toArray('.chapter').forEach(ch => {
    const num = ch.querySelector('.chapter-num');
    const lines = ch.querySelectorAll('.chapter-title .line span');
    const rule = ch.querySelector('.chapter-rule');
    const tl = gsap.timeline({ scrollTrigger: { trigger: ch, start: 'top 85%', once: true } });
    if (num) tl.fromTo(num, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' });
    if (lines.length) tl.to(lines, { yPercent: 0, duration: 0.7, ease: 'power4.out', stagger: 0.08 }, '-=0.2');
    if (rule) tl.to(rule, { scaleX: 1, duration: 0.7, ease: 'power3.out' }, '-=0.25');
  });

  // 1. Hero: Soft parallax depth
  const hero = document.getElementById('hero');
  if (hero) {
    gsap.to('#hero .hero-inner', {
      y: -30, opacity: 0.85, ease: 'none',
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.4
      }
    });
    gsap.to('#hero .scroll-cue', {
      opacity: 0, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: '+=100', scrub: true }
    });
  }

  // 2. Profile: Telemetry odometer count-up + lede reveal (plays to 100% completion)
  const profile = document.getElementById('profile');
  if (profile) {
    const statCounters = profile.querySelectorAll('.stat-counter');
    ScrollTrigger.create({
      trigger: profile,
      start: 'top 78%',
      once: true,
      onEnter: () => {
        gsap.fromTo('#profile .lede', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.75, ease: 'power3.out' });
        gsap.fromTo('#profile .stat-row', { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, stagger: 0.08, ease: 'power3.out', delay: 0.1 });
        statCounters.forEach(el => {
          const target = parseFloat(el.dataset.target) || 0;
          const start = parseFloat(el.dataset.start) || 0;
          const decimals = parseInt(el.dataset.decimals, 10) || 0;
          const pad = parseInt(el.dataset.pad, 10) || 0;
          const suffix = el.dataset.suffix || '';
          const obj = { val: start };
          gsap.to(obj, {
            val: target,
            duration: 1.4,
            ease: 'power2.out',
            onUpdate: () => {
              let formatted = decimals > 0 ? obj.val.toFixed(decimals) : Math.round(obj.val).toString();
              if (pad > 0 && decimals === 0) formatted = formatted.padStart(pad, '0');
              el.textContent = formatted + suffix;
            }
          });
        });
      }
    });
  }

  // 3. Experience: Timeline glowing stroke unroll + log entry illumination
  const exp = document.getElementById('experience');
  if (exp) {
    const timelineFill = document.getElementById('timelineFill');
    if (timelineFill) {
      gsap.fromTo(timelineFill, { height: '0%' }, {
        height: '100%', ease: 'none',
        scrollTrigger: {
          trigger: '#experience .timeline-track',
          start: 'top 75%',
          end: 'bottom 85%',
          scrub: 0.4
        }
      });
    }

    gsap.fromTo('#experience .log-entry', 
      { opacity: 0, y: 24 }, 
      {
        opacity: 1, y: 0, duration: 0.65, stagger: 0.12, ease: 'power3.out',
        scrollTrigger: { trigger: '#experience .timeline-track', start: 'top 80%', once: true }
      }
    );
  }

  // 4. Section 03: Pinned Horizontal Projects Reel (in exact document order)
  initProjectsReel();

  // 5. Achievements: 3D perspective tilt cards
  const ach = document.getElementById('achievements');
  if (ach) {
    gsap.fromTo('#achievements .ach-row',
      { rotateX: -14, transformPerspective: 800, opacity: 0, y: 24 },
      {
        rotateX: 0, opacity: 1, y: 0, duration: 0.65, stagger: 0.08, ease: 'power3.out',
        scrollTrigger: { trigger: '#achievements', start: 'top 78%', once: true }
      }
    );
  }

  // 6. Skills: Snappy spring chip pop-in
  const skills = document.getElementById('skills');
  if (skills) {
    gsap.fromTo('#skills .skill-row',
      { opacity: 0, y: 18 },
      {
        opacity: 1, y: 0, duration: 0.55, stagger: 0.08, ease: 'power3.out',
        scrollTrigger: { trigger: '#skills', start: 'top 80%', once: true }
      }
    );
    gsap.fromTo('#skills .skill-chips .skill-chip',
      { scale: 0.82, opacity: 0 },
      {
        scale: 1, opacity: 1, duration: 0.45, stagger: 0.015, ease: 'back.out(1.6)',
        scrollTrigger: { trigger: '#skills', start: 'top 78%', once: true }
      }
    );
  }

  // 7. Certifications: Failsafe reveal (never gets stuck at opacity: 0 on any device)
  const certs = document.getElementById('certifications');
  if (certs) {
    const certRows = certs.querySelectorAll('.cert-row');
    const revealCerts = () => {
      gsap.fromTo(certRows,
        { x: -14, opacity: 0.2 },
        { x: 0, opacity: 1, duration: 0.45, stagger: 0.035, ease: 'power2.out', overwrite: 'auto' }
      );
    };
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          revealCerts();
          obs.disconnect();
        }
      }, { rootMargin: '160px 0px' });
      obs.observe(certs);
    } else {
      certRows.forEach((r) => { r.style.opacity = '1'; });
    }
  }

  // 8. Contact: Full entrance illumination
  const contact = document.getElementById('contact');
  if (contact) {
    gsap.fromTo('#contact .contact-cell',
      { y: 26, opacity: 0 },
      {
        y: 0, opacity: 1, duration: 0.6, stagger: 0.12, ease: 'power3.out',
        scrollTrigger: { trigger: '#contact .contact-grid', start: 'top 85%', once: true }
      }
    );
  }

  // Ambient parallax layers
  const stripes = document.getElementById('heroStripes');
  const grainient = document.getElementById('heroGrainient');
  if (stripes) {
    gsap.to(stripes, {
      y: 120, x: 60, ease: 'none',
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: 0.6 }
    });
  }
  if (grainient) {
    gsap.to(grainient, {
      opacity: 0.2, ease: 'none',
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: 0.5 }
    });
  }
}

/* ============ Mobile / Reduced-Motion Fallback Animations ============ */
function initMobileSectionAnimations() {
  gsap.utils.toArray('.chapter').forEach(ch => {
    const num = ch.querySelector('.chapter-num');
    const lines = ch.querySelectorAll('.chapter-title .line span');
    const rule = ch.querySelector('.chapter-rule');
    const tl = gsap.timeline({ scrollTrigger: { trigger: ch, start: 'top 85%' } });
    if (num) tl.from(num, { y: 16, opacity: 0, duration: 0.5, ease: 'power3.out' });
    if (lines.length) tl.to(lines, { yPercent: 0, duration: 0.7, ease: 'power4.out', stagger: 0.06 }, '-=0.25');
    if (rule) tl.to(rule, { scaleX: 1, duration: 0.7, ease: 'power3.out' }, '-=0.3');
  });

  gsap.utils.toArray('.stat-counter').forEach(el => {
    const target = parseFloat(el.dataset.target) || 0;
    const start = parseFloat(el.dataset.start) || 0;
    const decimals = parseInt(el.dataset.decimals, 10) || 0;
    const pad = parseInt(el.dataset.pad, 10) || 0;
    const suffix = el.dataset.suffix || '';
    const obj = { val: start };

    gsap.to(obj, {
      val: target,
      duration: 1.5,
      ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      onUpdate: () => {
        let formatted = decimals > 0 ? obj.val.toFixed(decimals) : Math.round(obj.val).toString();
        if (pad > 0 && decimals === 0) formatted = formatted.padStart(pad, '0');
        el.textContent = formatted + suffix;
      }
    });
  });

  const timelineFill = document.getElementById('timelineFill');
  if (timelineFill) {
    gsap.fromTo(timelineFill, { height: '0%' }, {
      height: '100%', ease: 'none',
      scrollTrigger: { trigger: '#experience', start: 'top 70%', end: 'bottom 80%', scrub: 0.4 }
    });
  }

  gsap.from('#achievements .ach-row', {
    y: 20, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out',
    scrollTrigger: { trigger: '#achievements', start: 'top 88%', once: true }
  });

  gsap.from('#skills .skill-chips .skill-chip', {
    scale: 0.85, opacity: 0, duration: 0.4, stagger: 0.03, ease: 'back.out(1.7)',
    scrollTrigger: { trigger: '#skills', start: 'top 88%', once: true }
  });

  const certRowsMobile = document.querySelectorAll('#certifications .cert-row');
  if (certRowsMobile.length) {
    if ('IntersectionObserver' in window) {
      const certSection = document.getElementById('certifications');
      const obs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          gsap.to(certRowsMobile, { x: 0, opacity: 1, duration: 0.4, stagger: 0.03, ease: 'power2.out', overwrite: 'auto' });
          obs.disconnect();
        }
      }, { rootMargin: '160px 0px' });
      if (certSection) obs.observe(certSection);
    } else {
      certRowsMobile.forEach((r) => { r.style.opacity = '1'; });
    }
  }

  gsap.from('#contact .contact-cell', {
    y: 24, opacity: 0, duration: 0.5, stagger: 0.1, ease: 'power3.out',
    scrollTrigger: { trigger: '#contact .contact-grid', start: 'top 88%', once: true }
  });
}

/* ============ Overall Scroll Progress Bar + Back To Top ============ */
function initScrollUI() {
  const fill = document.getElementById('scanFill');
  const backTop = document.getElementById('backTop');

  if (fill) {
    gsap.set(fill, { scaleX: 0, transformOrigin: 'left' });
    gsap.to(fill, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.2
      }
    });
  }

  if (backTop) {
    const footer = document.querySelector('footer.site-footer, footer');
    ScrollTrigger.create({
      start: 500,
      onUpdate: (self) => {
        if (footer) {
          const footerRect = footer.getBoundingClientRect();
          // Hide floating backTop when footer action pill is in view or near bottom
          if (footerRect.top < window.innerHeight - 80) {
            backTop.classList.remove('show');
            return;
          }
        }
        backTop.classList.toggle('show', window.scrollY > 500);
      }
    });
    backTop.addEventListener('click', () => scrollToSection(0, 0));
  }
}

/* ============ Follow-Scroll SVG Line ============ */
function initLinePath() {
  if (window.innerWidth <= 768) return;
  const path = document.getElementById('scrollLinePath');
  if (!path) return;
  const len = path.getTotalLength();
  path.style.strokeDasharray = len;
  path.style.strokeDashoffset = len;
  gsap.to(path, {
    strokeDashoffset: 0,
    ease: 'none',
    scrollTrigger: {
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.4
    }
  });
}

/* ============ Navigation & Active Section Tracking ============ */
function initNav() {
  const menuBtn = document.getElementById('menuBtn');
  const mobileNav = document.getElementById('mobileNav');
  const desktopNavLinks = document.querySelectorAll('header nav.tabs a');
  const mobileNavLinks = document.querySelectorAll('#mobileNav a');
  const allNavLinks = [...desktopNavLinks, ...mobileNavLinks];

  let menuOpen = false;

  function toggleMenu(state) {
    menuOpen = (typeof state === 'boolean') ? state : !menuOpen;
    if (!menuBtn || !mobileNav) return;
    menuBtn.setAttribute('aria-expanded', menuOpen);

    if (menuOpen) {
      mobileNav.removeAttribute('inert');
      mobileNav.classList.add('open');
      document.body.style.overflow = 'hidden';
      if (lenis) lenis.stop();
      menuBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;
      gsap.to(mobileNav, { yPercent: 100, duration: 0.5, ease: 'power4.inOut' });
      gsap.to(mobileNavLinks, { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out', delay: 0.1 });
    } else {
      mobileNav.setAttribute('inert', '');
      mobileNav.classList.remove('open');
      document.body.style.overflow = '';
      if (lenis) lenis.start();
      menuBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`;
      gsap.to(mobileNav, { yPercent: 0, duration: 0.4, ease: 'power4.inOut' });
      gsap.set(mobileNavLinks, { opacity: 0, y: 25 });
    }
  }

  if (menuBtn) {
    menuBtn.addEventListener('click', () => toggleMenu());
  }

  // Intercept anchor and in-page hash clicks for smooth scrolling and auto-close mobile nav
  document.querySelectorAll('a[href]').forEach(a => {
    const rawHref = a.getAttribute('href');
    if (!rawHref) return;

    // Check for in-page hash (#section or index.html#section)
    let targetId = null;
    if (rawHref.startsWith('#')) {
      targetId = rawHref;
    } else if (rawHref.includes('#') && (rawHref.startsWith('index.html#') || rawHref.startsWith('./index.html#'))) {
      targetId = rawHref.substring(rawHref.indexOf('#'));
    }

    if (targetId && targetId !== '#') {
      a.addEventListener('click', (e) => {
        const targetEl = document.querySelector(targetId);
        if (targetEl || targetId === '#hero') {
          e.preventDefault();
          toggleMenu(false);
          if (history.pushState) {
            history.pushState(null, '', targetId);
          }
          if (targetId === '#hero') {
            scrollToSection(0, 0);
          } else {
            scrollToSection(targetEl, 0);
          }
        }
      });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) toggleMenu(false);
  });

  // Active section tracking via live viewport positions (immune to GSAP pin & iframe height shifts)
  const sectionMapping = [
    { trigger: '#hero', href: '#hero' },
    { trigger: '#profile', href: '#profile' },
    { trigger: '#experience', href: '#experience' },
    { trigger: '#projects', href: '#projects' },
    { trigger: '#achievements', href: '#projects' },
    { trigger: '#skills', href: '#skills' },
    { trigger: '#certifications', href: '#skills' },
    { trigger: '#contact', href: '#contact' }
  ];

  const trackedSections = sectionMapping
    .map(({ trigger, href }) => ({ el: document.querySelector(trigger), href }))
    .filter(({ el }) => Boolean(el));

  let currentActiveHref = null;
  let spyTicking = false;

  function setActive(activeHref) {
    if (activeHref === currentActiveHref) return;
    currentActiveHref = activeHref;
    allNavLinks.forEach(link => {
      const isTarget = link.getAttribute('href') === activeHref;
      link.classList.toggle('active', isTarget);
    });
  }

  function updateActiveNav() {
    spyTicking = false;
    if (!trackedSections.length) return;

    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight;
    const winHeight = window.innerHeight;

    // Top of page -> Home
    if (scrollTop < 40) {
      setActive('#hero');
      return;
    }

    // Bottom of page -> Contact
    if (scrollTop + winHeight >= docHeight - 60) {
      setActive('#contact');
      return;
    }

    // Pick the last section whose top has crossed the reading line (35% down viewport)
    const triggerLine = winHeight * 0.35;
    let activeHref = trackedSections[0].href;

    for (let i = 0; i < trackedSections.length; i++) {
      const rect = trackedSections[i].el.getBoundingClientRect();
      if (rect.top <= triggerLine) {
        activeHref = trackedSections[i].href;
      } else {
        break;
      }
    }

    setActive(activeHref);
  }

  function scheduleNavSpy() {
    if (spyTicking) return;
    spyTicking = true;
    requestAnimationFrame(updateActiveNav);
  }

  window.addEventListener('scroll', scheduleNavSpy, { passive: true });
  window.addEventListener('resize', scheduleNavSpy, { passive: true });
  window.addEventListener('load', updateActiveNav);
  if (window.lenis && typeof window.lenis.on === 'function') {
    window.lenis.on('scroll', scheduleNavSpy);
  }
  updateActiveNav();
}

/* ============ Project Detail Modal ============ */
function initModal() {
  const overlay = document.getElementById('modalOverlay');
  if (!overlay) return;

  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalStack = document.getElementById('modalStack');
  const modalGithubLink = document.getElementById('modalGithubLink');
  const closeBtn = document.getElementById('modalClose');
  let lastFocused = null;

  function openModal(card) {
    lastFocused = document.activeElement;
    if (modalTitle) modalTitle.textContent = card.dataset.title || '';
    if (modalBody) modalBody.textContent = card.dataset.body || '';

    if (modalStack) {
      modalStack.innerHTML = (card.dataset.stack || '')
        .split(',')
        .filter(Boolean)
        .map(s => `<span class="stack-chip">${s.trim()}</span>`)
        .join('');
    }

    if (modalGithubLink) {
      if (card.dataset.url) {
        modalGithubLink.href = card.dataset.url;
        modalGithubLink.style.display = 'inline-flex';
      } else {
        modalGithubLink.style.display = 'none';
      }
    }

    overlay.classList.add('open');
    overlay.inert = false;
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lenis) lenis.stop();
    gsap.fromTo('#modalBox', { scale: 0.94, y: 20 }, { scale: 1, y: 0, duration: 0.35, ease: 'power3.out' });
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    overlay.classList.remove('open');
    overlay.inert = true;
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lenis) lenis.start();
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  // Bind to cards (pointer convenience) and explicit deep dive button (accessible keyboard control)
  document.querySelectorAll('.project-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      openModal(card);
    });

    const btn = card.querySelector('.btn-details');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openModal(card);
      });
    }
  });

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (!overlay.classList.contains('open')) return;
    if (e.key === 'Escape') {
      closeModal();
      return;
    }
    if (e.key === 'Tab') {
      const focusable = Array.from(overlay.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter(el => el.offsetParent !== null);
      if (focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });
}

/* ============ WebGL2 Grainient Fluid Shader Hero ============ */
let heroGrainientInstance = null;

const GRAINIENT_DARK_CONFIG = {
  colors: ['#030806', '#061510', '#0f2b22', '#1f4739', '#3f3021', '#c2984e'],
  lightMode: false
};

const GRAINIENT_LIGHT_CONFIG = {
  colors: ['#eff4f1', '#dfe9e3', '#c1d4c9', '#8eada0', '#4f7062', '#1e352b'],
  lightMode: false
};

const GRAINIENT_PURPLE_CONFIG = {
  colors: ['#04070d', '#0c1322', '#142c2a', '#263a47', '#42525e', '#7fb9bf'],
  lightMode: false
};

function getGrainientConfig(theme) {
  const currentTheme = theme || document.documentElement.getAttribute('data-theme') || 'dark';
  if (currentTheme === 'purple') return GRAINIENT_PURPLE_CONFIG;
  return currentTheme === 'light' ? GRAINIENT_LIGHT_CONFIG : GRAINIENT_DARK_CONFIG;
}


/* ============ Hero Scene Controller (Contour Lines vs Still Motion) ============ */
function initHeroSceneController() {
  const STORAGE_KEY = 'portfolio-hero-scene';
  const normalizeMode = (m) => (m === 'contour' ? 'contour' : 'ocean');

  let currentMode = normalizeMode(document.documentElement.getAttribute('data-hero-scene'));
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ocean' || saved === 'contour') currentMode = saved;
  } catch (e) {}

  document.documentElement.setAttribute('data-hero-scene', currentMode);

  window.PortfolioHeroScene = {
    getMode: () => currentMode,
    setMode: (nextMode) => {
      const mode = normalizeMode(nextMode);
      if (mode === currentMode) return mode;
      currentMode = mode;
      try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) {}
      document.documentElement.setAttribute('data-hero-scene', mode);
      window.dispatchEvent(new CustomEvent('heroscenechange', { detail: { mode } }));
      return mode;
    }
  };
}

/* ============ Hero Right-Side 2D Silk Contour Ribbons ============ */
function initHeroContourArt() {
  const canvas = document.getElementById('heroContourCanvas');
  const hero = document.getElementById('hero');
  if (!canvas || !hero) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const parseColor = (raw, fallback) => {
    const val = (raw || '').trim();
    if (val.startsWith('#')) {
      const hex = val.slice(1);
      if (hex.length === 3) {
        return {
          r: parseInt(hex[0] + hex[0], 16),
          g: parseInt(hex[1] + hex[1], 16),
          b: parseInt(hex[2] + hex[2], 16)
        };
      }
      if (hex.length >= 6) {
        return {
          r: parseInt(hex.slice(0, 2), 16),
          g: parseInt(hex.slice(2, 4), 16),
          b: parseInt(hex.slice(4, 6), 16)
        };
      }
    }
    const m = val.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (m) return { r: +m[1], g: +m[2], b: +m[3] };
    return fallback;
  };

  let palette = {
    ink: { r: 244, g: 243, b: 240 },
    accent: { r: 217, g: 56, b: 44 },
    isLight: false
  };

  const refreshPalette = () => {
    const cs = getComputedStyle(document.documentElement);
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    const ink = parseColor(cs.getPropertyValue('--ink'), { r: 244, g: 243, b: 240 });
    const accentVar = theme === 'purple' ? '--scarlet' : '--accent-red';
    const accent = parseColor(cs.getPropertyValue(accentVar), { r: 217, g: 56, b: 44 });
    palette = { ink, accent, isLight: theme === 'light' };
  };
  refreshPalette();

  window.addEventListener('themechange', refreshPalette);
  new MutationObserver(refreshPalette).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });

  let w = 0, h = 0, dpr = 1;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  let ptrX = w * 0.72, ptrY = h * 0.48;
  let targetX = w * 0.72, targetY = h * 0.48;
  let hover = 0, targetHover = 0;
  let isDragging = false;
  let lastDragPulse = 0;
  const ripples = [];

  const spawnRipple = (x, y, amp = 18) => {
    ripples.push({ x, y, r: 0, speed: 240, maxR: Math.max(w, h) * 0.65, amp });
    if (ripples.length > 5) ripples.shift();
  };

  const toLocal = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  hero.addEventListener('pointerenter', (e) => {
    const p = toLocal(e);
    targetX = p.x;
    targetY = p.y;
    targetHover = 1;
  });

  hero.addEventListener('pointermove', (e) => {
    const p = toLocal(e);
    targetX = p.x;
    targetY = p.y;
    targetHover = 1;
    if (isDragging) {
      const now = performance.now();
      if (now - lastDragPulse > 120) {
        spawnRipple(p.x, p.y, 12);
        lastDragPulse = now;
      }
    }
  }, { passive: true });

  hero.addEventListener('pointerleave', () => {
    targetHover = 0;
    isDragging = false;
  });

  hero.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button')) return;
    const p = toLocal(e);
    isDragging = true;
    targetX = p.x;
    targetY = p.y;
    targetHover = 1;
    spawnRipple(p.x, p.y, 20);
  });

  window.addEventListener('pointerup', () => { isDragging = false; });

  const RIBBONS = 18;
  const STEPS = 84;
  let elapsed = 0;
  let lastTime = performance.now();
  let rafId = null;
  let inView = true;
  let isSceneActive = document.documentElement.getAttribute('data-hero-scene') === 'contour';
  let pauseTimer = null;

  const drawFrame = (dt) => {
    elapsed += dt;
    ptrX += (targetX - ptrX) * Math.min(1, dt * 6.5);
    ptrY += (targetY - ptrY) * Math.min(1, dt * 6.5);
    hover += (targetHover - hover) * Math.min(1, dt * 5);

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += rp.speed * dt;
      if (rp.r > rp.maxR) ripples.splice(i, 1);
    }

    ctx.clearRect(0, 0, w, h);

    const { ink, accent, isLight } = palette;
    const baseAlpha = isLight ? 0.14 : 0.17;
    const spreadY = h * 0.56;
    const topY = (h - spreadY) * 0.52;

    for (let i = 0; i < RIBBONS; i++) {
      const t = i / (RIBBONS - 1);
      const yBase = topY + t * spreadY;
      const centerWeight = 1 - Math.abs(t - 0.5) * 1.35;
      const phase = i * 0.24;

      let crestEnergy = 0;
      const xs = new Float32Array(STEPS + 1);
      const ys = new Float32Array(STEPS + 1);

      for (let s = 0; s <= STEPS; s++) {
        const u = s / STEPS;
        const x = u * w;

        const sweep = Math.sin(u * 2.6 - 0.6) * 42;
        const w1 = Math.sin(u * 4.4 + elapsed * 0.58 + phase) * 26;
        const w2 = Math.cos(u * 7.8 - elapsed * 0.36 + phase * 1.2) * 11;
        let y = yBase + sweep + (w1 + w2) * (0.45 + Math.max(0, centerWeight) * 0.55);

        if (hover > 0.004) {
          const dx = x - ptrX;
          const dy = y - ptrY;
          const distSq = dx * dx + dy * dy;
          const radius = 175;
          const inf = Math.exp(-distSq / (radius * radius)) * hover;
          const smoothDir = dy / Math.sqrt(distSq + 3600);
          const harmonicBend = Math.cos((dx / radius) * Math.PI * 0.85) * 16;
          y += smoothDir * inf * 46 + harmonicBend * inf;
          crestEnergy = Math.max(crestEnergy, inf * 0.85);
        }

        for (let rIdx = 0; rIdx < ripples.length; rIdx++) {
          const rp = ripples[rIdx];
          const dx = x - rp.x;
          const dy = y - rp.y;
          const dist = Math.hypot(dx, dy);
          const band = Math.exp(-Math.pow((dist - rp.r) / 52, 2));
          const fade = Math.max(0, 1 - rp.r / rp.maxR);
          const wave = Math.sin((dist - rp.r) * 0.11) * band * fade * rp.amp;
          y += wave;
          crestEnergy = Math.max(crestEnergy, band * fade * 0.75);
        }

        xs[s] = x;
        ys[s] = y;
      }

      const mix = Math.min(1, crestEnergy * 0.85);
      const r = Math.round(ink.r + (accent.r - ink.r) * mix);
      const g = Math.round(ink.g + (accent.g - ink.g) * mix);
      const b = Math.round(ink.b + (accent.b - ink.b) * mix);
      const alpha = Math.min(0.68, baseAlpha * (0.4 + Math.max(0, centerWeight) * 0.75) + mix * 0.28);

      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (let s = 1; s < STEPS; s++) {
        const mx = (xs[s] + xs[s + 1]) * 0.5;
        const my = (ys[s] + ys[s + 1]) * 0.5;
        ctx.quadraticCurveTo(xs[s], ys[s], mx, my);
      }
      ctx.lineTo(xs[STEPS], ys[STEPS]);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.8 + mix * 0.65;
      ctx.stroke();
    }
  };

  const loop = (now) => {
    if (!inView || document.hidden || window.innerWidth <= 900 || !isSceneActive) {
      rafId = null;
      return;
    }
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    drawFrame(dt);
    rafId = requestAnimationFrame(loop);
  };

  const syncLoop = () => {
    if (reduceMotion) {
      if (isSceneActive) drawFrame(0);
      return;
    }
    if (inView && !document.hidden && window.innerWidth > 900 && isSceneActive) {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  window.addEventListener('heroscenechange', (e) => {
    clearTimeout(pauseTimer);
    const mode = e?.detail?.mode || document.documentElement.getAttribute('data-hero-scene');
    if (mode !== 'ocean') {
      isSceneActive = true;
      resize();
      syncLoop();
    } else {
      pauseTimer = setTimeout(() => {
        isSceneActive = false;
        syncLoop();
      }, 950);
    }
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      syncLoop();
    }, { threshold: 0.01 }).observe(hero);
  }
  document.addEventListener('visibilitychange', syncLoop);
  window.addEventListener('resize', syncLoop, { passive: true });
  syncLoop();
}

function initHeroGrainient() {
  const container = document.getElementById('heroGrainient');
  if (!container) return null;
  if (typeof initGrainient !== 'function') {
    container.classList.add('grainient-fallback');
    return null;
  }

  const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  const cfg = getGrainientConfig(currentTheme);

  try {
    heroGrainientInstance = initGrainient(container, {
      colors: cfg.colors,
      lightMode: cfg.lightMode,
      type: 'linear',
      angle: 55,
      flow: 0.8,
      silk: 0.4,
      grainAmount: 0,
      grainSize: 1.0,
      grainAnimated: false,
      speed: 0.9,
      interactive: true,
      clickSwirl: true,
      intro: true
    });
  } catch (err) {
    console.warn('[Grainient] WebGL init error, using CSS gradient fallback:', err);
    heroGrainientInstance = null;
  }

  if (!heroGrainientInstance) {
    container.classList.add('grainient-fallback');
  } else {
    container.classList.remove('grainient-fallback');
    container.classList.add('grainient-active');
  }

  window.heroGrainientInstance = heroGrainientInstance;
  return heroGrainientInstance;
}

// Seamlessly transition shader when theme changes
window.addEventListener('themechange', (e) => {
  const newTheme = e.detail && e.detail.theme;
  if (heroGrainientInstance && typeof heroGrainientInstance.update === 'function') {
    const cfg = getGrainientConfig(newTheme);
    heroGrainientInstance.update({
      colors: cfg.colors,
      lightMode: cfg.lightMode
    });
  }
});

/* ============ Custom Minimal Red Dot Cursor for Laptop Viewports ============ */
function initCustomCursor() {
  if (reduceMotion) return;

  const isLaptopOrDesktop = () => {
    return window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 769px)').matches;
  };

  // Remove any legacy ring element
  const oldRing = document.querySelector('.custom-cursor-ring');
  if (oldRing) oldRing.remove();

  let dot = document.querySelector('.custom-cursor-dot');
  if (!dot) {
    dot = document.createElement('div');
    dot.className = 'custom-cursor-dot';
    document.body.appendChild(dot);
  }

  const updateCursorAvailability = () => {
    if (isLaptopOrDesktop()) {
      document.body.classList.add('has-custom-cursor');
    } else {
      document.body.classList.remove('has-custom-cursor');
      gsap.set(dot, { opacity: 0 });
    }
  };

  updateCursorAvailability();
  window.addEventListener('resize', updateCursorAvailability);

  // Set initial position centered
  gsap.set(dot, { xPercent: -50, yPercent: -50, opacity: 0 });

  // Ultra-responsive GSAP quickTo setters for 60-120fps hardware-accelerated tracking
  const setDotX = gsap.quickTo(dot, 'x', { duration: 0.02, ease: 'none' });
  const setDotY = gsap.quickTo(dot, 'y', { duration: 0.02, ease: 'none' });

  let isVisible = false;
  let isOverInteractive = false;

  const onPointerMove = (e) => {
    if (!isLaptopOrDesktop()) return;

    if (!isVisible) {
      isVisible = true;
      gsap.to(dot, { opacity: 1, duration: 0.2, overwrite: 'auto' });
    }

    setDotX(e.clientX);
    setDotY(e.clientY);
  };

  const onMouseLeave = () => {
    isVisible = false;
    gsap.to(dot, { opacity: 0, duration: 0.2, overwrite: 'auto' });
  };

  const onMouseEnter = () => {
    if (!isLaptopOrDesktop()) return;
    isVisible = true;
    gsap.to(dot, { opacity: 1, duration: 0.2, overwrite: 'auto' });
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('mouseleave', onMouseLeave);
  document.addEventListener('mouseenter', onMouseEnter);

  // Interactive selector: links, buttons, cards, controls revert to normal hand pointing cursor
  const interactiveSelector = 'a, button, .btn, .project-card, .case, .tab, .case-link, .btn-details, .cert-verify-link, input, textarea, select, [role="button"], #backTop, .theme-toggle, #menuBtn, summary';

  document.addEventListener('mouseover', (e) => {
    if (!isLaptopOrDesktop()) return;
    const target = e.target.closest(interactiveSelector);
    if (target) {
      isOverInteractive = true;
      dot.classList.add('cursor-interactive');
    }
  });

  document.addEventListener('mouseout', (e) => {
    if (!isLaptopOrDesktop()) return;
    const target = e.target.closest(interactiveSelector);
    if (target) {
      isOverInteractive = false;
      dot.classList.remove('cursor-interactive');
    }
  });

  // Click feedback
  document.addEventListener('mousedown', () => {
    if (!isLaptopOrDesktop()) return;
    dot.classList.add('cursor-active');
  });

  document.addEventListener('mouseup', () => {
    if (!isLaptopOrDesktop()) return;
    dot.classList.remove('cursor-active');
  });
}

/* ============ Dynamic Time-Based Greeting ============ */
function initDynamicGreeting() {
  const getGreetingData = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
      return {
        greeting: 'Good morning',
        preloader: 'GOOD MORNING',
        nav: 'Good morning',
        period: 'morning'
      };
    } else if (hour >= 12 && hour < 16) {
      return {
        greeting: 'Good afternoon',
        preloader: 'GOOD AFTERNOON',
        nav: 'Good afternoon',
        period: 'afternoon'
      };
    } else if (hour >= 16 && hour < 19) {
      return {
        greeting: 'Good evening',
        preloader: 'GOOD EVENING',
        nav: 'Good evening',
        period: 'evening'
      };
    } else {
      return {
        greeting: 'Good night',
        preloader: 'GOOD NIGHT',
        nav: 'Good night',
        period: 'night'
      };
    }
  };

  const applyGreeting = () => {
    const { greeting, preloader, nav } = getGreetingData();

    // 1. Hero Eyebrow Greeting
    const heroGreetingEl = document.getElementById('heroGreeting');
    if (heroGreetingEl) {
      heroGreetingEl.textContent = greeting;
    }

    // 2. Preloader Subtitle
    const preloaderGreetingEl = document.getElementById('preloaderGreeting');
    if (preloaderGreetingEl) {
      preloaderGreetingEl.textContent = preloader;
    }

    // 3. Mobile Navigation Header
    const navGreetingEl = document.getElementById('navGreeting');
    if (navGreetingEl) {
      navGreetingEl.textContent = nav;
    }

    // 4. Contact Closing Line Greeting
    const contactGreetingEl = document.getElementById('contactGreeting');
    if (contactGreetingEl) {
      contactGreetingEl.textContent = `${greeting} — `;
    }
  };

  applyGreeting();
  // Auto-refresh every minute to transition smoothly across hour boundaries
  setInterval(applyGreeting, 60000);
}

/* ============ Magnetic Buttons ============ */
function initMagneticButtons() {
  if (reduceMotion) return;
  document.querySelectorAll('.btn, #backTop, #footerActionPill, .footer-cta-btn, .case-link').forEach(btn => {
    btn.addEventListener('mousemove', e => {
      const r = btn.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      gsap.to(btn, { x: x * 0.24, y: y * 0.3, duration: 0.35, ease: 'power3.out' });
    });
    btn.addEventListener('mouseleave', () => {
      gsap.to(btn, { x: 0, y: 0, duration: 0.55, ease: 'elastic.out(1, 0.4)' });
    });
  });
}

/* ============ BlurText Typography ============ */
function initBlurTypography() {
  if (typeof initBlurText !== 'function' || reduceMotion) return;
  const closingLine = document.querySelector('.closing-line');
  if (closingLine) {
    initBlurText(closingLine, {
      effect: 'blur',
      animateBy: 'words',
      direction: 'top',
      trigger: 'view',
      delay: 45,
      stepDuration: 0.35,
      blur: 8,
      distance: 20
    });
  }
}

/* ============ Live IST Time Widget ============ */
function initLiveIstClock() {
  const clockElements = document.querySelectorAll('.live-clock, #liveIstClock, #headerIstClock, #heroIstClock, #mobileIstClock');
  if (!clockElements.length) return;

  const updateClock = () => {
    let fullTime = '';
    let shortTime = '';
    let rawTime = '';

    try {
      const now = new Date();
      rawTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(now);

      shortTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(now);

      fullTime = `${rawTime} IST`;
    } catch (e) {
      const d = new Date();
      const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
      const ist = new Date(utc + (3600000 * 5.5));
      const pad = (n) => String(n).padStart(2, '0');
      rawTime = `${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}`;
      shortTime = `${pad(ist.getHours())}:${pad(ist.getMinutes())}`;
      fullTime = `${rawTime} IST`;
    }

    clockElements.forEach(el => {
      const format = el.dataset.format;
      if (format === 'raw') {
        el.textContent = rawTime;
      } else if (format === 'short') {
        el.textContent = `${shortTime} IST`;
      } else {
        el.textContent = fullTime;
      }
    });
  };

  updateClock();
  setInterval(updateClock, 1000);
}

/* ============ Modern Studio Giant Name Footer (Reflexlabs & ReactBits Aesthetics) ============ */
function initModernFooter() {
  const footer = document.querySelector('.site-footer');
  if (!footer) return;

  // 1. Interactive Action Pill / Back to Top
  const actionPill = document.getElementById('footerActionPill');
  if (actionPill) {
    actionPill.addEventListener('click', (e) => {
      e.preventDefault();
      scrollToSection(0, 0);
    });
  }

  // 3. Cinematic Video-Masked Giant Name Typography & ScrollTrigger
  initCinematicFooterTypography(footer);
}

/**
 * Cinematic Video-Masked Footer Typography
 * Renders theme-specific video inside `#giantName` using an exact SVG text mask,
 * driven by a bidirectional GSAP ScrollTrigger entrance/exit timeline synced with Lenis.
 */
function initCinematicFooterTypography(footer) {
  const giantWrapper = document.getElementById('giantNameWrapper');
  const giantTrack = document.getElementById('giantNameTrack');
  const giantName = document.getElementById('giantName');
  if (!giantWrapper || !giantTrack || !giantName) return;

  // Prevent duplicate initialization
  if (giantTrack.dataset.cinematicInit === 'true') return;
  giantTrack.dataset.cinematicInit = 'true';

  const THEME_VIDEOS = {
    dark: 'assets/cinematic/light.mp4',
    light: 'assets/cinematic/light.mp4',
    purple: 'assets/cinematic/light.mp4'
  };

  function getActiveTheme() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
  }

  function getVideoSrc(theme) {
    return THEME_VIDEOS[theme] || THEME_VIDEOS.dark;
  }

  // Ensure video overlay & SVG mask containers exist (single video element only)
  let videoWrap = document.getElementById('giantNameVideoWrap');
  let videoEl = document.getElementById('giantNameVideo');
  let maskSvg = document.getElementById('giantNameMaskSvg');
  let maskEl = document.getElementById('giantNameVideoMask');

  if (!videoWrap) {
    videoWrap = document.createElement('div');
    videoWrap.id = 'giantNameVideoWrap';
    videoWrap.className = 'giant-name-video-wrap';
    videoWrap.setAttribute('aria-hidden', 'true');

    videoEl = document.createElement('video');
    videoEl.id = 'giantNameVideo';
    videoEl.className = 'giant-name-video';
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.loop = true;
    videoEl.autoplay = true;
    videoEl.preload = 'auto';
    videoEl.poster = 'assets/cinematic/poster.webp';

    maskSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    maskSvg.id = 'giantNameMaskSvg';
    maskSvg.setAttribute('class', 'giant-name-mask-svg');
    maskSvg.setAttribute('aria-hidden', 'true');
    maskSvg.setAttribute('width', '0');
    maskSvg.setAttribute('height', '0');
    maskSvg.innerHTML = '<defs><mask id="giantNameVideoMask" maskUnits="userSpaceOnUse"></mask></defs>';

    videoWrap.appendChild(videoEl);
    videoWrap.appendChild(maskSvg);
    giantTrack.appendChild(videoWrap);
    maskEl = document.getElementById('giantNameVideoMask');
  }

  // Reduced motion or Save-Data fallback: static gradient typography without scroll/video motion
  const saveData = navigator.connection && navigator.connection.saveData;
  if (reduceMotion || saveData) {
    videoWrap.style.display = 'none';
    gsap.set(giantTrack, { opacity: 1, yPercent: 0, filter: 'none' });
    return;
  }

  let isFooterVisible = false;
  let currentTheme = getActiveTheme();
  let hasLoadedInitialSrc = false;

  // Measure exact baseline of each .char and sync SVG <mask> text geometry
  function updateMaskPositions() {
    if (!maskEl || !giantTrack || !giantName) return;
    const trackRect = giantTrack.getBoundingClientRect();
    if (trackRect.width <= 0 || trackRect.height <= 0) return;

    // Oversize mask bounds to eliminate any subpixel rectangular edge bleed during scroll/transform
    maskEl.setAttribute('x', '-50');
    maskEl.setAttribute('y', '-50');
    maskEl.setAttribute('width', String(trackRect.width + 100));
    maskEl.setAttribute('height', String(trackRect.height + 100));

    const chars = giantName.querySelectorAll('.char');
    let textMarkup = `<rect x="-50" y="-50" width="${trackRect.width + 100}" height="${trackRect.height + 100}" fill="black" />`;

    chars.forEach((ch) => {
      const bSpan = document.createElement('span');
      bSpan.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
      ch.appendChild(bSpan);
      const bRect = bSpan.getBoundingClientRect();
      bSpan.remove();

      const chRect = ch.getBoundingClientRect();
      const x = chRect.left - trackRect.left;
      const y = bRect.bottom - trackRect.top;
      const style = window.getComputedStyle(ch);

      const safeChar = ch.textContent
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      textMarkup += `<text x="${x}" y="${y}" fill="white" font-family="${style.fontFamily.replace(/"/g, "'")}" font-weight="${style.fontWeight}" font-size="${style.fontSize}" letter-spacing="${style.letterSpacing}">${safeChar}</text>`;
    });

    maskEl.innerHTML = textMarkup;
    videoWrap.style.visibility = 'visible';
  }

  function ensureVideoSource(theme) {
    const targetSrc = getVideoSrc(theme);
    const currentSrcAttr = videoEl.getAttribute('src');
    if (currentSrcAttr !== targetSrc) {
      videoEl.setAttribute('src', targetSrc);
      videoEl.load();
    }
    hasLoadedInitialSrc = true;
  }

  function playVideoSafely() {
    if (!videoEl) return;
    if (!hasLoadedInitialSrc) {
      ensureVideoSource(currentTheme);
    }
    const playPromise = videoEl.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        if (err && err.name === 'AbortError') return;
        // Autoplay restricted: graceful fallback to static gradient
        videoWrap.style.opacity = '0';
        gsap.set(giantName, { opacity: 1 });
      });
    }
  }

  function pauseVideoSafely() {
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }
  }

  function handleThemeSwitch(newTheme) {
    const resolvedTheme = newTheme || getActiveTheme();
    if (resolvedTheme === currentTheme && hasLoadedInitialSrc) return;
    currentTheme = resolvedTheme;

    const targetSrc = getVideoSrc(resolvedTheme);
    if (!hasLoadedInitialSrc && !isFooterVisible) {
      // Defer network load until footer approaches viewport
      return;
    }

    // If the target video file is already loaded (e.g. dark <-> light sharing light.mp4), keep playing seamlessly
    if (videoEl.getAttribute('src') === targetSrc) {
      if (isFooterVisible) playVideoSafely();
      return;
    }

    const onReady = () => {
      videoEl.removeEventListener('canplay', onReady);
      if (isFooterVisible) {
        playVideoSafely();
        gsap.to(videoWrap, { opacity: 1, duration: 0.35, ease: 'power2.out', overwrite: 'auto' });
      }
    };

    if (isFooterVisible) {
      gsap.to(videoWrap, {
        opacity: 0.2,
        duration: 0.18,
        ease: 'power1.out',
        onComplete: () => {
          videoEl.addEventListener('canplay', onReady, { once: true });
          videoEl.setAttribute('src', targetSrc);
          videoEl.load();
          playVideoSafely();
        }
      });
    } else {
      videoEl.setAttribute('src', targetSrc);
      videoEl.load();
    }
  }

  // Handle video decoding/network failure gracefully
  const onVideoError = () => {
    gsap.to(videoWrap, { opacity: 0, duration: 0.25 });
  };
  videoEl.addEventListener('error', onVideoError);

  // Listen to existing themechange event from theme.js / terminal.js
  const onThemeChange = (e) => {
    const nextTheme = e.detail && e.detail.theme ? e.detail.theme : getActiveTheme();
    handleThemeSwitch(nextTheme);
  };
  window.addEventListener('themechange', onThemeChange);

  // Initial mask measurement (and re-sync once web fonts finish loading)
  updateMaskPositions();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      updateMaskPositions();
      if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
    });
  }

  // Responsive mask recalculation
  let resizeRaf = null;
  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        updateMaskPositions();
        if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
      });
    });
    resizeObserver.observe(giantTrack);
  }

  // Preload footer video immediately after initial page load so scrolling down is instant & lag-free
  const warmFooterVideo = () => {
    ensureVideoSource(currentTheme);
  };
  if (document.readyState === 'complete') {
    if ('requestIdleCallback' in window) requestIdleCallback(warmFooterVideo, { timeout: 1000 });
    else setTimeout(warmFooterVideo, 300);
  } else {
    window.addEventListener('load', () => {
      if ('requestIdleCallback' in window) requestIdleCallback(warmFooterVideo, { timeout: 1000 });
      else setTimeout(warmFooterVideo, 300);
    }, { once: true });
  }

  // IntersectionObserver to start playback ahead of viewport and pause outside viewport
  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isFooterVisible = entry.isIntersecting;
          if (entry.isIntersecting) {
            playVideoSafely();
          } else {
            pauseVideoSafely();
          }
        });
      },
      { rootMargin: '600px 0px 600px 0px', threshold: 0.01 }
    );
    io.observe(giantWrapper);
  }

  // Bidirectional Scroll-Driven Entrance & Exit Timeline via GSAP + ScrollTrigger
  const isSmallMobile = window.innerWidth <= 640;
  const ctx = gsap.context(() => {
    gsap.set(giantTrack, {
      yPercent: 20,
      opacity: 0,
      filter: isSmallMobile ? 'none' : 'blur(10px)'
    });

    gsap.set(giantName, {
      opacity: 1
    });

    gsap.set(videoWrap, {
      opacity: 0
    });

    gsap.set(videoEl, {
      scale: 1.08
    });

    const footerTl = gsap.timeline({
      scrollTrigger: {
        id: 'cinematicFooterTypography',
        trigger: giantWrapper,
        start: 'top 96%',
        end: 'bottom 98%',
        scrub: 0.85,
        invalidateOnRefresh: true,
        onEnter: () => {
          isFooterVisible = true;
          playVideoSafely();
        },
        onEnterBack: () => {
          isFooterVisible = true;
          playVideoSafely();
        },
        onLeaveBack: () => {
          isFooterVisible = false;
          pauseVideoSafely();
        }
      }
    });

    footerTl.to(
      giantTrack,
      {
        yPercent: 0,
        opacity: 1,
        filter: isSmallMobile ? 'none' : 'blur(0px)',
        ease: 'power2.out',
        duration: 0.75
      },
      0
    );

    footerTl.to(
      videoEl,
      {
        scale: 1,
        ease: 'power2.out',
        duration: 0.85
      },
      0.15
    );

    footerTl.to(
      videoWrap,
      {
        opacity: 1,
        ease: 'power2.out',
        duration: 0.75
      },
      0.25
    );

    // Fade out underlying static gradient text as video mask reveals to prevent edge halo bleed
    footerTl.to(
      giantName,
      {
        opacity: 0,
        ease: 'power2.out',
        duration: 0.65
      },
      0.35
    );
  }, giantWrapper);

  // Expose cleanup hook on window for lifecycle safety
  window.__cleanupCinematicFooter = () => {
    ctx.revert();
    window.removeEventListener('themechange', onThemeChange);
    videoEl.removeEventListener('error', onVideoError);
    if (resizeObserver) resizeObserver.disconnect();
    if (io) io.disconnect();
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
  };
}

/* ============ Card Spotlight: Soft Red Radial Glow Following Pointer ============ */
function initCardSpotlight() {
  const cards = document.querySelectorAll('.project-card, .case, [data-spotlight]');
  if (!cards.length) return;

  cards.forEach(card => {
    let rafId = null;

    const onPointerMove = (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);
        card.style.setProperty('--spotlight-opacity', '1');
      });
    };

    const onPointerEnter = (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);
      card.style.setProperty('--spotlight-opacity', '1');
    };

    const onPointerLeave = () => {
      if (rafId) cancelAnimationFrame(rafId);
      card.style.setProperty('--spotlight-opacity', '0');
    };

    card.addEventListener('pointermove', onPointerMove, { passive: true });
    card.addEventListener('pointerenter', onPointerEnter, { passive: true });
    card.addEventListener('pointerleave', onPointerLeave, { passive: true });
  });
}

/* ============ Minimal Branded Intro Preloader ============ */
function initPreloader(onComplete) {
  const preloader = document.getElementById('preloader');
  if (!preloader) {
    if (onComplete) onComplete();
    return;
  }

  // If user prefers reduced motion or already saw intro this session, skip immediately
  let seenIntro = false;
  try { seenIntro = sessionStorage.getItem('jgr_intro_shown') === '1'; } catch (e) {}
  if (reduceMotion || seenIntro) {
    preloader.style.display = 'none';
    if (onComplete) onComplete();
    return;
  }
  try { sessionStorage.setItem('jgr_intro_shown', '1'); } catch (e) {}

  // Lock scrolling during preloader intro
  document.body.classList.add('loading-lock');
  if (lenis) lenis.stop();

  const fill = document.getElementById('preloaderFill');
  const pctEl = document.getElementById('preloaderPct');
  const statusEl = document.getElementById('preloaderStatusText');
  const content = preloader.querySelector('.preloader-content');
  const shield = preloader.querySelector('.preloader-shield');

  let isDismissed = false;
  let handleKeySkip = null;
  const dismiss = () => {
    if (isDismissed) return;
    isDismissed = true;
    if (handleKeySkip) {
      window.removeEventListener('keydown', handleKeySkip);
      handleKeySkip = null;
    }

    // Smooth curtain lift animation
    const exitTl = gsap.timeline({
      onComplete: () => {
        document.body.classList.remove('loading-lock');
        preloader.style.display = 'none';
        if (lenis) lenis.start();
        ScrollTrigger.refresh();
      }
    });

    exitTl
      .to(content, { opacity: 0, y: -12, duration: 0.22, ease: 'power2.in', force3D: true })
      .to(preloader, { yPercent: -100, duration: 0.5, ease: 'power3.inOut', force3D: true }, '-=0.05')
      .add(() => {
        if (onComplete) onComplete();
      });
  };

  // Skip instantly on click or keyboard press
  preloader.addEventListener('click', dismiss);
  handleKeySkip = (e) => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      dismiss();
    }
  };
  window.addEventListener('keydown', handleKeySkip, { once: true });

  // Progress counter and draw-in animation
  const progressObj = { value: 0 };
  const introTl = gsap.timeline();

  if (shield) {
    introTl.fromTo(shield,
      { scale: 0.86, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' }
    );
  }

  introTl.to(progressObj, {
    value: 100,
    duration: 0.68,
    ease: 'power2.inOut',
    onUpdate: () => {
      const val = Math.round(progressObj.value);
      if (fill) fill.style.width = val + '%';
      if (pctEl) pctEl.textContent = val + '%';
      if (statusEl) {
        if (val < 40) {
          statusEl.textContent = 'INITIALIZING ENCLAVE';
        } else if (val < 85) {
          statusEl.textContent = 'SECURING PERIMETER';
        } else {
          statusEl.textContent = 'SECURITY CLEARED';
        }
      }
    },
    onComplete: () => {
      setTimeout(dismiss, 90);
    }
  }, '-=0.12');

  // Failsafe auto-dismiss after 1.25s
  setTimeout(dismiss, 1250);
}

/* ============ Service Worker Registration (Offline Resilience) ============ */
function initServiceWorker() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      const isSubpath = window.location.pathname.startsWith('/PORTFOLIO');
      const swUrl = isSubpath ? '/PORTFOLIO/sw.js' : './sw.js';
      navigator.serviceWorker.register(swUrl).then((reg) => {
        console.log('[SW] Service worker registered successfully:', reg.scope);
      }).catch((err) => {
        console.warn('[SW] Service worker registration failed:', err);
      });
    });
  }
}

/* ============ Live Network Resilience HUD ============ */
function initNetworkStatusMonitor() {
  let hud = document.getElementById('networkHud');
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'networkHud';
    hud.className = 'network-hud';
    hud.setAttribute('role', 'status');
    hud.setAttribute('aria-live', 'polite');
    hud.innerHTML = `
      <span class="network-hud-dot" aria-hidden="true"></span>
      <span class="network-hud-text" id="networkHudText">AIR-GAP ACTIVE // Connection Severed</span>
      <button class="network-hud-retry" id="networkHudRetry" type="button">Retry</button>
    `;
    document.body.appendChild(hud);
  }

  const hudText = document.getElementById('networkHudText');
  const hudRetry = document.getElementById('networkHudRetry');
  let hideTimeout = null;

  function showOffline() {
    clearTimeout(hideTimeout);
    hud.classList.remove('online');
    hud.classList.add('visible');
    if (hudText) hudText.textContent = 'AIR-GAP ACTIVE // Offline Mode';
    if (hudRetry) {
      hudRetry.textContent = 'Retry Uplink';
      hudRetry.style.display = 'inline-block';
      hudRetry.disabled = false;
    }
  }

  function showOnline() {
    clearTimeout(hideTimeout);
    hud.classList.add('online', 'visible');
    if (hudText) hudText.textContent = 'UPLINK RESTORED // System Reconnected';
    if (hudRetry) hudRetry.style.display = 'none';

    hideTimeout = setTimeout(() => {
      hud.classList.remove('visible');
    }, 3800);
  }

  async function retryPing() {
    if (hudRetry) {
      hudRetry.textContent = 'Probing...';
      hudRetry.disabled = true;
    }

    try {
      if (window.location.protocol.startsWith('http')) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        await fetch('favicon.ico?probe=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: controller.signal });
        clearTimeout(timeoutId);
      } else {
        await new Promise((r) => setTimeout(r, 350));
      }
      if (navigator.onLine) {
        showOnline();
      } else {
        throw new Error('Offline');
      }
    } catch (e) {
      if (navigator.onLine) {
        showOnline();
      } else {
        if (hudRetry) {
          hudRetry.textContent = 'Still Offline';
          setTimeout(() => {
            if (hudRetry) {
              hudRetry.textContent = 'Retry Uplink';
              hudRetry.disabled = false;
            }
          }, 1500);
        }
      }
    }
  }

  if (hudRetry) {
    hudRetry.addEventListener('click', retryPing);
  }

  window.addEventListener('offline', showOffline);
  window.addEventListener('online', showOnline);

  if (!navigator.onLine) {
    showOffline();
  }
}

/* ============ UX Utilities: Header Terminal Launcher & Copy Email ============ */
function initUxUtilities() {
  const termBtn = document.getElementById('terminalLaunchBtn');
  if (termBtn) {
    termBtn.addEventListener('click', () => {
      if (window.cyberTerminal && typeof window.cyberTerminal.open === 'function') {
        window.cyberTerminal.open();
      }
    });
  }

  document.querySelectorAll('.copy-email-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const email = btn.dataset.email || '2008zpm@gmail.com';
      const origHtml = btn.innerHTML;

      const onCopied = () => {
        btn.classList.add('copied');
        btn.textContent = 'Copied ✓';
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = origHtml;
        }, 2000);
      };

      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(email).then(onCopied).catch(() => {
          const ta = document.createElement('textarea');
          ta.value = email;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          onCopied();
        });
      } else {
        const ta = document.createElement('textarea');
        ta.value = email;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        onCopied();
      }
    });
  });
}

/* ============ Minimal 1-Line Yearly GitHub Contribution Graph (52 Weeks) ============ */
function initGitHubPulse() {
  const textEl = document.getElementById('githubPulseText');
  const sparkEl = document.getElementById('githubSparkline');
  if (!textEl || !sparkEl) return;

  const CACHE_KEY = 'jgr_gh_year_v1';
  const CACHE_TTL = 15 * 60 * 1000;
  const WEEKS = 52;

  const renderGraph = (weeks) => {
    sparkEl.innerHTML = '';
    const list = Array.isArray(weeks) && weeks.length === WEEKS
      ? weeks
      : Array.from({ length: WEEKS }, () => ({ count: 0, label: 'No data' }));
    const maxVal = Math.max(1, ...list.map((w) => w.count));

    list.forEach(({ count, label }) => {
      const cell = document.createElement('span');
      let lvl = 0;
      if (count > 0) {
        const ratio = count / maxVal;
        lvl = ratio >= 0.72 ? 4 : ratio >= 0.42 ? 3 : ratio >= 0.18 ? 2 : 1;
      }
      cell.className = 'gh-cell' + (lvl ? ` lvl-${lvl}` : '');
      cell.title = `${label}: ${count} contribution${count === 1 ? '' : 's'}`;
      sparkEl.appendChild(cell);
    });
  };

  const renderPulse = (data) => {
    if (!data) return;
    if (typeof data.total === 'number') {
      textEl.innerHTML = `GITHUB // <strong>${data.total} CONTRIBUTIONS</strong> · 1Y`;
    }
    renderGraph(data.weeks);
  };

  renderGraph(null);

  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && cached.ts && (Date.now() - cached.ts) < CACHE_TTL) {
      renderPulse(cached.data);
      return;
    }
  } catch {}

  const fetchPulse = async () => {
    if (!navigator.onLine) return;
    try {
      const res = await fetch('https://github-contributions-api.jogruber.de/v4/cyber-jabez?y=last');
      if (!res.ok) return;
      const json = await res.json();
      const contribs = Array.isArray(json.contributions) ? json.contributions : [];
      if (!contribs.length) return;

      // Group last 364 days into 52 weekly cells
      const slice = contribs.slice(-WEEKS * 7);
      const weeks = [];
      const fmt = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      for (let i = 0; i < slice.length; i += 7) {
        const chunk = slice.slice(i, i + 7);
        const count = chunk.reduce((sum, d) => sum + (d.count || 0), 0);
        const label = chunk.length > 1 ? `${fmt(chunk[0].date)} – ${fmt(chunk[chunk.length - 1].date)}` : fmt(chunk[0].date);
        weeks.push({ count, label });
      }
      while (weeks.length < WEEKS) weeks.unshift({ count: 0, label: 'No data' });

      const total = (json.total && typeof json.total.lastYear === 'number')
        ? json.total.lastYear
        : weeks.reduce((s, w) => s + w.count, 0);

      const data = { total, weeks: weeks.slice(-WEEKS) };
      renderPulse(data);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data })); } catch {}
    } catch {}
  };

  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(fetchPulse, { timeout: 1500 });
    } else {
      setTimeout(fetchPulse, 700);
    }
  }, { once: true });
}

/* ============ Main Boot Sequence ============ */
function boot() {
  initServiceWorker();
  initNetworkStatusMonitor();
  initDynamicGreeting();
  initLiveIstClock();
  initUxUtilities();
  initGitHubPulse();
  const main = document.querySelector('main');
  if (main) gsap.set(main, { opacity: 1 });

  initHeroSceneController();
  initHeroGrainient();
  initHeroContourArt();
  initNav();
  initScrollUI();
  initLinePath();
  initSectionPinning();
  initBlurTypography();
  initCustomCursor();
  initMagneticButtons();
  initCardSpotlight();
  initModal();
  initModernFooter();
  initPreloader(() => {
    pageIntro();
  });

  // Refresh ScrollTrigger once fonts load or layout stabilizes
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      ScrollTrigger.refresh();
    });
  } else {
    setTimeout(() => ScrollTrigger.refresh(), 300);
  }

  // Window resize handler: recalculate ScrollTrigger pinning
  window.addEventListener('resize', () => {
    ScrollTrigger.refresh();
  });

  // Handle direct navigation with hash on initial load
  if (window.location.hash) {
    const hashTarget = document.querySelector(window.location.hash);
    if (hashTarget) {
      setTimeout(() => {
        scrollToSection(hashTarget, 0);
      }, 350);
    }
  }
}

boot();

/* Failsafe to guarantee visibility */
window.addEventListener('load', () => {
  setTimeout(() => {
    const main = document.querySelector('main');
    if (main && getComputedStyle(main).opacity === '0') gsap.set(main, { opacity: 1 });
    if (!hasPageIntroRun) {
      pageIntro();
    } else if (document.querySelector('.hero-name .word-mask span')) {
      gsap.to('.hero-name .word-mask span', { yPercent: 0, opacity: 1, rotateX: 0, duration: 0.4 });
    }
    ScrollTrigger.refresh();
  }, 2800);
});
