/* ============================================================
   SLEDGE — BEYOND THE FRAME
   Vanilla JS: navigation, editorial archive, project viewer,
   contact form (EmailJS).
   ============================================================ */
(() => {
  'use strict';

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));
  const pad2 = (number) => String(number).padStart(2, '0');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));

  /* ---------- Footer year ---------- */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ============================================================
     NAVIGATION
     ============================================================ */
  const nav = $('#nav');
  const navToggle = $('#navToggle');
  const navLinks = $('#navLinks');
  const navIndicator = $('#navIndicator');
  const navLinkEls = $$('.nav__link');
  const mainEl = $('#main');
  const footerEl = $('.footer');
  const backToTop = $('#backToTop');

  function setMenu(open, restoreFocus = true) {
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');

    if (mainEl) mainEl.inert = open;
    if (footerEl) footerEl.inert = open;

    if (open) {
      window.setTimeout(() => {
        const firstLink = navLinkEls[0];
        if (firstLink) firstLink.focus({ preventScroll: true });
      }, 80);
    } else if (restoreFocus && navToggle.offsetParent !== null) {
      navToggle.focus({ preventScroll: true });
    }
  }

  if (navToggle) {
    navToggle.addEventListener('click', () => {
      setMenu(!nav.classList.contains('is-open'));
    });
  }

  navLinkEls.forEach((link) => {
    link.addEventListener('click', () => {
      if (nav.classList.contains('is-open')) setMenu(false, false);
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
    }
  });

  function positionIndicator() {
    if (!navIndicator) return;
    const activeLink = navLinkEls.find((link) => link.classList.contains('is-active'));
    if (!activeLink || window.getComputedStyle(navIndicator).display === 'none') {
      navIndicator.style.opacity = '0';
      return;
    }
    const linkRect = activeLink.getBoundingClientRect();
    const parentRect = navLinks.getBoundingClientRect();
    navIndicator.style.width = `${linkRect.width}px`;
    navIndicator.style.transform = `translateX(${linkRect.left - parentRect.left}px)`;
    navIndicator.style.opacity = '1';
  }

  const sectionIds = ['home', 'tools', 'work', 'expertise', 'about', 'contact'];
  const navSections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

  function updateActiveSection() {
    if (!navSections.length) return;
    const marker = window.scrollY + 150;
    let current = navSections[0];

    navSections.forEach((section) => {
      if (section.offsetTop <= marker) current = section;
    });

    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      current = navSections[navSections.length - 1];
    }

    navLinkEls.forEach((link) => {
      const active = link.getAttribute('href') === `#${current.id}`;
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    positionIndicator();
  }

  function onScroll() {
    nav.classList.toggle('is-scrolled', window.scrollY > 24);
    if (backToTop) backToTop.classList.toggle('is-visible', window.scrollY > 600);
    updateActiveSection();
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 900 && nav.classList.contains('is-open')) setMenu(false, false);
    positionIndicator();
  });

  updateActiveSection();
  window.addEventListener('load', positionIndicator);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(positionIndicator);
  }

  /* ============================================================
     SECTION REVEALS
     ============================================================ */
  const revealTargets = $$('.section-head, .expertise__intro, .capabilities, .about__portrait, .about__copy, .service, .quote, .contact__intro, .form');
  revealTargets.forEach((element) => element.classList.add('reveal'));

  let revealObserver = null;

  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealTargets.forEach((element) => revealObserver.observe(element));
  } else {
    revealTargets.forEach((element) => element.classList.add('is-visible'));
  }

  /* ============================================================
     TOOLS MARQUEE
     ============================================================ */
  const marquee = $('#toolsMarquee');
  const marqueeTrack = $('#toolsTrack');

  if (marquee && marqueeTrack) {
    const marqueeGroup = $('.marquee__group', marqueeTrack);
    const hoverCapable = window.matchMedia('(hover: hover) and (pointer: fine)');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    const BASE_SPEED = 26; /* px per second */
    const HOVER_SPEED = 5; /* slowed on hover, never fully stopped */

    let clones = [];
    let period = 0;
    let offset = 0;
    let speed = 0;
    let lastTime = 0;
    let rafId = null;
    let hovered = false;
    let focused = false;
    let inView = true;
    let observer = null;
    let resizeObserver = null;

    const canAnimate = () => hoverCapable.matches && !prefersReduced.matches;

    function ensureCoverage() {
      if (!period) return;
      /* enough copies that the strip covers the viewport at any loop offset */
      const needed = Math.max(2, Math.ceil(marquee.clientWidth / period) + 1);

      while (marqueeTrack.children.length < needed) {
        const copy = marqueeGroup.cloneNode(true);
        copy.setAttribute('aria-hidden', 'true');
        copy.querySelectorAll('[tabindex]').forEach((el) => el.removeAttribute('tabindex'));
        marqueeTrack.appendChild(copy);
        clones.push(copy);
      }

      while (marqueeTrack.children.length > needed) {
        const last = clones.pop();
        if (last) last.remove();
      }
    }

    function removeClones() {
      clones.forEach((copy) => copy.remove());
      clones = [];
    }

    function measure() {
      period = marqueeGroup.offsetWidth;
      ensureCoverage();
    }

    function schedule() {
      if (rafId === null) rafId = window.requestAnimationFrame(frame);
    }

    function frame(now) {
      rafId = null;
      if (!canAnimate()) return;
      if (!inView) return;

      if (!lastTime) lastTime = now;
      const dt = Math.min(now - lastTime, 64) / 1000;
      lastTime = now;

      const target = (hovered || focused) ? HOVER_SPEED : BASE_SPEED;
      /* ease toward the target speed so hover changes are never abrupt */
      speed += (target - speed) * Math.min(1, dt * 2.6);

      if (period > 0) {
        offset = (offset + speed * dt) % period;
        marqueeTrack.style.transform = `translate3d(${-offset}px, 0, 0)`;
      }
      schedule();
    }

    function start() {
      if (!canAnimate()) {
        stop();
        return;
      }
      measure();
      marquee.classList.add('is-animated');

      if (!observer && 'IntersectionObserver' in window) {
        observer = new IntersectionObserver((entries) => {
          inView = entries[0].isIntersecting;
          if (inView && canAnimate()) schedule();
        }, { rootMargin: '120px 0px' });
        observer.observe(marquee);
      }

      if (!resizeObserver && 'ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(() => { if (canAnimate()) measure(); });
        resizeObserver.observe(marquee);
      }

      lastTime = 0;
      schedule();
    }

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      removeClones();
      marquee.classList.remove('is-animated');
      marqueeTrack.style.transform = '';
      offset = 0;
      speed = 0;
      lastTime = 0;
    }

    function sync() {
      if (canAnimate()) start();
      else stop();
    }

    marquee.addEventListener('mouseenter', () => { hovered = true; });
    marquee.addEventListener('mouseleave', () => { hovered = false; });
    marquee.addEventListener('focusin', () => { focused = true; });
    marquee.addEventListener('focusout', () => { focused = false; });

    hoverCapable.addEventListener('change', sync);
    prefersReduced.addEventListener('change', sync);

    sync();
  }

  /* ============================================================
     PORTFOLIO DATA
     Cloudinary assets preserved exactly as supplied.
     ============================================================ */
  const CLD_IMG = 'https://res.cloudinary.com/dsmoqcyx/image/upload/f_auto,q_auto';
  const CLD_VID = 'https://res.cloudinary.com/dsmoqcyx/video/upload';

  const portfolioData = [
    /* ── Thumbnails ───────────────────────────────────────── */
    {
      id: 'arslan-ash',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Arslan Ash – Pro Gamer',
      image: `${CLD_IMG}/arslan_ash.pngcpy.png`,
      description: 'High-impact gaming thumbnail for top Tekken pro player.'
    },
    {
      id: 'claudio',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Claudio – Cinematic Edit',
      image: `${CLD_IMG}/claudio_thumbnail.png_cpy.png`,
      description: 'Cinematic character-focused thumbnail with strong typography.'
    },
    {
      id: 'dominant',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Dominant',
      image: `${CLD_IMG}/dominant_cpy.jpg`,
      description: 'Power-forward thumbnail communicating dominance and authority.'
    },
    {
      id: 'feng',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Feng – Character Art',
      image: `${CLD_IMG}/feng_gay.png`,
      description: 'Character-driven thumbnail with expressive visual language.'
    },
    {
      id: 'alisa',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Alisa – Bad Matchup',
      image: `${CLD_IMG}/alisa_bad_matchup.jpg`,
      description: 'Strategic thumbnail highlighting competitive gaming dynamics.'
    },
    {
      id: 'atif',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Atif – Destroyed Me',
      image: `${CLD_IMG}/atif_but_destroyed_me.png`,
      description: 'Intense gaming moment captured in thumbnail design.'
    },
    {
      id: 'low-vs-butt',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Low vs Butt – Reaction',
      image: `${CLD_IMG}/lowvsbutt_reaction.jpg`,
      description: 'Reaction thumbnail for viral gaming content.'
    },
    {
      id: 'shani-king',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Shani King',
      image: `${CLD_IMG}/shaniking_cpy.jpg`,
      description: 'Royal-themed thumbnail with bold visual impact.'
    },
    {
      id: 'shani-king-2',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Shani King – Vol. 2',
      image: `${CLD_IMG}/shani_king_2_cpy.jpg`,
      description: 'Sequel design maintaining strong brand identity.'
    },
    {
      id: 'yosh',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Yosh – Gaming',
      image: `${CLD_IMG}/yosh.jpgcy.jpg`,
      description: 'Dynamic gaming thumbnail with engaging visuals.'
    },
    {
      id: 'bebar-bhai',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Bebar Bhai',
      image: `${CLD_IMG}/bebar_bhai_yt_thumbnail_1.jpg`,
      description: 'Custom YouTube thumbnail with bold visual design.'
    },
    {
      id: 'ishn-vs-jac',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Ishn Williams vs Jac 8',
      image: `${CLD_IMG}/ishn_williams_vs_jac8.jpg`,
      description: 'High-stakes match thumbnail capturing competitive intensity.'
    },
    {
      id: 'law-buffed',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Law Buffed',
      image: `${CLD_IMG}/lawbuffed.jpg`,
      description: 'Punchy thumbnail focused on gameplay meta shift.'
    },
    {
      id: 'tick-tick',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Tick Tick Tikok',
      image: `${CLD_IMG}/tickticktikok.jpg`,
      description: 'Energetic thumbnail with vibrant visual storytelling.'
    },
    {
      id: 'williams-vs-abid',
      filter: 'thumbnails',
      label: 'Thumbnails',
      type: 'image',
      ratio: '16 / 9',
      title: 'Williams vs Abid Rajpoot',
      image: `${CLD_IMG}/williams_vs_abid_rajpoot.jpg`,
      description: 'Rivalry match thumbnail with striking character contrast.'
    },

    /* ── Motion graphics ──────────────────────────────────── */
    {
      id: 'never-give-up',
      filter: 'motion',
      label: 'Motion Graphics',
      type: 'image',
      ratio: '16 / 9',
      title: 'Never Give Up',
      image: `${CLD_IMG}/never_give_up_cpy.jpg`,
      description: 'Motivational video edit with dynamic visual pacing.'
    },
    {
      id: 'never-give-up-2',
      filter: 'motion',
      label: 'Motion Graphics',
      type: 'image',
      ratio: '16 / 9',
      title: 'Never Give Up – Ep. 2',
      image: `${CLD_IMG}/never_give_up2_cpy.jpg`,
      description: 'Continuation of a powerful inspirational video series.'
    },
    {
      id: 'the-return',
      filter: 'motion',
      label: 'Motion Graphics',
      type: 'image',
      ratio: '16 / 9',
      title: 'The Return',
      image: `${CLD_IMG}/returncpy.jpg`,
      description: 'Dramatic comeback video with high-energy motion design.'
    },
    {
      id: 'speed-edit',
      filter: 'motion',
      label: 'Motion Graphics',
      type: 'image',
      ratio: '16 / 9',
      title: 'Speed Edit',
      image: `${CLD_IMG}/speed_cpy.jpg`,
      description: 'Fast-paced video edit showcasing technical motion skills.'
    },

    /* ── Branding ─────────────────────────────────────────── */
    {
      id: 'brand-1',
      filter: 'branding',
      label: 'Branding',
      type: 'image',
      ratio: '16 / 9',
      title: 'Brand Identity – Vol. 1',
      image: `${CLD_IMG}/Artboard_1.png`,
      description: 'Complete visual identity system for a modern brand.'
    },
    {
      id: 'brand-2',
      filter: 'branding',
      label: 'Branding',
      type: 'image',
      ratio: '16 / 9',
      title: 'Brand Identity – Vol. 2',
      image: `${CLD_IMG}/Artboard_2.png`,
      description: 'Cohesive brand system with typography and color design.'
    },
    {
      id: 'brand-3',
      filter: 'branding',
      label: 'Branding',
      type: 'image',
      ratio: '16 / 9',
      title: 'Social Media Kit',
      image: `${CLD_IMG}/Artboard_3.png`,
      description: 'Branded social media graphics for a consistent presence.'
    },
    {
      id: 'brand-4',
      filter: 'branding',
      label: 'Branding',
      type: 'image',
      ratio: '16 / 9',
      title: 'Visual Content Suite',
      image: `${CLD_IMG}/Artboard_4.png`,
      description: 'Multi-platform creative suite for digital-first brands.'
    },

    /* ── Posters / social graphics ────────────────────────── */
    {
      id: 'social-22',
      filter: 'graphics',
      label: 'Posters / Social',
      type: 'image',
      ratio: '3 / 4',
      title: 'Social Post',
      image: `${CLD_IMG}/22.jpg`,
      description: 'Gaming social media creative.'
    },
    {
      id: 'social-chuch',
      filter: 'graphics',
      label: 'Posters / Social',
      type: 'image',
      ratio: '3 / 4',
      title: 'Chuch Edit',
      image: `${CLD_IMG}/chuchcuchuc.jpg`,
      description: 'Eye-catching Instagram post design.'
    },
    {
      id: 'social-haris',
      filter: 'graphics',
      label: 'Posters / Social',
      type: 'image',
      ratio: '3 / 4',
      title: 'Haris – Post',
      image: `${CLD_IMG}/harissss.jpg`,
      description: 'Clean and bold social media graphic.'
    },
    {
      id: 'social-insta-2',
      filter: 'graphics',
      label: 'Posters / Social',
      type: 'image',
      ratio: '3 / 4',
      title: 'Insta Post 2',
      image: `${CLD_IMG}/insta_post_2.jpg`,
      description: 'Scroll-stopping Instagram creative.'
    },

    /* ── Video editing / YouTube Shorts ───────────────────── */
    {
      id: 'resident-evil',
      filter: 'video',
      label: 'Video Editing',
      type: 'video',
      ratio: '9 / 16',
      title: 'Resident Evil Shorts Edit',
      video: `${CLD_VID}/Residen_evil_shorts_edit.mp4`,
      description: 'Cinematic short-form edit inspired by Resident Evil.'
    },
    {
      id: 'wesker',
      filter: 'video',
      label: 'Video Editing',
      type: 'video',
      ratio: '9 / 16',
      title: 'Wesker Edit',
      video: `${CLD_VID}/Wesker_edit.mp4`,
      description: 'High-energy character edit featuring Wesker.'
    },
    {
      id: 'rabbi-1',
      filter: 'video',
      label: 'Video Editing',
      type: 'video',
      ratio: '9 / 16',
      title: "Rabbi's Edit – Vol. 1",
      video: `${CLD_VID}/rabbi_s_edit_1.mp4`,
      description: 'Short-form gaming edit, Vol. 1.'
    },
    {
      id: 'rabbi-2',
      filter: 'video',
      label: 'Video Editing',
      type: 'video',
      ratio: '9 / 16',
      title: "Rabbi's Edit – Vol. 2",
      video: `${CLD_VID}/rabbi_s_edit_2.mp4`,
      description: 'Short-form gaming edit, Vol. 2.'
    },
    {
      id: 'rabbi-3',
      filter: 'video',
      label: 'Video Editing',
      type: 'video',
      ratio: '9 / 16',
      title: "Rabbi's Edit – Vol. 3",
      video: `${CLD_VID}/rabbi_s_edit_3.mp4`,
      description: 'Short-form gaming edit, Vol. 3.'
    }
  ];

  /* Curated selections resolve against the dataset by id - no duplicated records.
     They are representative picks for variety of media and discipline, not a ranking. */
  const itemById = (id) => portfolioData.find((item) => item.id === id);
  const curate = (ids, fallbackCount) => {
    const picked = ids.map(itemById).filter(Boolean);
    return picked.length ? picked : portfolioData.slice(0, fallbackCount);
  };

  const indexItems = curate([
    'arslan-ash', 'social-chuch', 'never-give-up', 'brand-2', 'resident-evil',
    'shani-king', 'social-insta-2', 'speed-edit', 'brand-4', 'rabbi-1'
  ], 10);

  const exhibitionItems = curate([
    'arslan-ash', 'brand-3', 'social-haris', 'wesker', 'never-give-up', 'claudio'
  ], 6);

  const filterLabels = {
    all: 'All work',
    thumbnails: 'Thumbnails',
    graphics: 'Posters / Social Graphics',
    branding: 'Branding',
    motion: 'Motion Graphics',
    video: 'Video Editing'
  };

  function getItemsForFilter(filter) {
    if (filter !== 'all') return portfolioData.filter((item) => item.filter === filter);
    const groups = ['thumbnails', 'video', 'graphics', 'branding', 'motion']
      .map((key) => portfolioData.filter((item) => item.filter === key));
    const mixed = [];
    let index = 0;
    while (mixed.length < portfolioData.length) {
      groups.forEach((group) => {
        if (group[index]) mixed.push(group[index]);
      });
      index += 1;
    }
    return mixed;
  }

  /* ============================================================
     WORK · ARCHIVE + EXHIBITION + INDEX
     ============================================================ */
  const archiveOverlay = $('#archive');
  const archiveGrid = $('#archiveGrid');
  const archiveStatus = $('#archiveStatus');
  const archiveClose = $('#archiveClose');
  const archiveBackdrop = $('#archiveBackdrop');
  const archiveOpenBtn = $('#openArchive');
  const archiveTotal = $('#archiveTotal');
  const workNote = $('#workNote');
  const filterButtons = $$('.filter');
  const thumbnailPattern = [7, 5, 6, 4, 4, 5, 7, 6, 6, 4, 4, 5, 7, 5, 6];
  const mixedPattern = [7, 5, 4, 6, 4, 5, 7, 3, 4, 6, 6, 4, 5, 7, 4, 4];

  let currentFilter = 'all';
  let currentItems = [];
  let switchTimer = null;
  let cardObserver = null;
  let archiveRendered = false;
  let archiveTrigger = null;

  function getSpan(item, index) {
    if (item.type === 'video') return 3;
    if (item.filter === 'graphics') return 4;
    if (item.filter === 'branding') return 6;
    if (item.filter === 'motion') return 4;
    if (item.filter === 'thumbnails') return thumbnailPattern[index % thumbnailPattern.length];
    return mixedPattern[index % mixedPattern.length];
  }

  function updateCounts() {
    $$('[data-count]').forEach((element) => {
      const key = element.dataset.count;
      element.textContent = key === 'all'
        ? portfolioData.length
        : portfolioData.filter((item) => item.filter === key).length;
    });
  }

  function cardTemplate(item, index) {
    const number = pad2(index + 1);
    const media = item.type === 'video'
      ? `<video class="work-card__video" data-src="${item.video}" muted playsinline loop preload="none" tabindex="-1" aria-hidden="true"></video>
         <span class="work-card__play" aria-hidden="true"></span>`
      : `<img src="${item.image}" alt="${escapeHTML(item.title)} — ${escapeHTML(item.label)} by SLEDGE" loading="lazy" decoding="async" />`;

    return `<article class="work-card" data-kind="${item.filter}" style="--span:${getSpan(item, index)};--ratio:${item.ratio};--delay:${Math.min(index, 10) * 45}ms" tabindex="0" role="button" aria-label="${escapeHTML(item.label)} ${number}: ${escapeHTML(item.title)}" data-index="${index}">
      <div class="work-card__frame">
        ${media}
        <span class="work-card__veil" aria-hidden="true"></span>
        <span class="work-card__type">${escapeHTML(item.label)}</span>
        <span class="work-card__index">${number}</span>
      </div>
      <div class="work-card__meta">
        <h3 class="work-card__title">${escapeHTML(item.title)}</h3>
        <span class="work-card__arrow" aria-hidden="true"></span>
      </div>
    </article>`;
  }

  function emptyTemplate(filter) {
    return `<div class="work-empty">
      <span class="eyebrow">Curated archive</span>
      <h3>New work is being added.</h3>
      <p>${escapeHTML(filterLabels[filter] || 'This discipline')} is part of the practice, but the archive doesn't have a piece in this category yet. Explore the full body of work in the meantime.</p>
      <button class="btn btn--ghost" type="button" data-reset-filter>View all work <span aria-hidden="true">→</span></button>
    </div>`;
  }

  function observeCards() {
    const cards = $$('.work-card', archiveGrid);
    if (!cards.length) return;

    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      cards.forEach((card) => card.classList.add('is-visible'));
      return;
    }

    if (!cardObserver) {
      cardObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            cardObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    }

    cards.forEach((card) => cardObserver.observe(card));
  }

  function setupHoverVideo(card) {
    if (!finePointer.matches) return;
    const video = $('.work-card__video', card);
    if (!video) return;
    let hoverTimer = null;

    card.addEventListener('mouseenter', () => {
      hoverTimer = window.setTimeout(() => {
        if (!video.getAttribute('src')) video.src = video.dataset.src;
        const playAttempt = video.play();
        if (playAttempt && typeof playAttempt.catch === 'function') playAttempt.catch(() => {});
      }, 220);
    });

    card.addEventListener('mouseleave', () => {
      window.clearTimeout(hoverTimer);
      video.pause();
      try {
        video.currentTime = 0;
      } catch (error) {
        /* metadata may not be loaded yet */
      }
    });
  }

  function bindCards() {
    $$('.work-card', archiveGrid).forEach((card) => {
      const index = Number(card.dataset.index);
      const open = () => openViewer(currentItems, index, card);

      card.addEventListener('click', open);
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      });

      const item = currentItems[index];
      if (item && item.type === 'video') setupHoverVideo(card);
    });
  }

  function renderArchive(filter) {
    currentFilter = filter;
    currentItems = getItemsForFilter(filter);

    if (cardObserver) cardObserver.disconnect();

    archiveGrid.innerHTML = currentItems.length
      ? currentItems.map((item, index) => cardTemplate(item, index)).join('')
      : emptyTemplate(filter);
    archiveGrid.setAttribute('aria-busy', 'false');

    bindCards();
    observeCards();

    if (archiveStatus) {
      archiveStatus.textContent = currentItems.length
        ? `${currentItems.length} ${filter === 'all' ? 'works' : `${filterLabels[filter]} works`} shown.`
        : `No ${filterLabels[filter]} in the archive yet.`;
    }

    const resetButton = $('[data-reset-filter]', archiveGrid);
    if (resetButton) resetButton.addEventListener('click', () => applyFilter('all'));
  }

  function applyFilter(filter) {
    if (filter === currentFilter && archiveGrid.children.length) return;

    filterButtons.forEach((button) => {
      const active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });

    window.clearTimeout(switchTimer);

    if (reduceMotion.matches) {
      renderArchive(filter);
      return;
    }

    archiveGrid.classList.add('is-switching');
    archiveGrid.setAttribute('aria-busy', 'true');
    switchTimer = window.setTimeout(() => {
      renderArchive(filter);
      window.requestAnimationFrame(() => archiveGrid.classList.remove('is-switching'));
    }, 200);
  }

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => applyFilter(button.dataset.filter));
  });

  if (archiveGrid) {
    archiveGrid.addEventListener('error', (event) => {
      const image = event.target;
      if (image && image.tagName === 'IMG') {
        const frame = image.closest('.work-card__frame');
        if (frame) frame.classList.add('is-broken');
        image.remove();
      }
    }, true);

    updateCounts();

    if (workNote) {
      workNote.textContent = `${portfolioData.length} works · ${new Set(portfolioData.map((item) => item.filter)).size} disciplines`;
    }
    if (archiveTotal) {
      archiveTotal.textContent = `(${portfolioData.length})`;
    }
  }

  /* ============================================================
     WORK · ARCHIVE OVERLAY
     ============================================================ */
  const pageRegions = [$('#main'), $('.footer'), $('#nav')].filter(Boolean);

  function syncScrollLock() {
    const viewerOpen = typeof viewer !== 'undefined' && viewer && viewer.classList.contains('is-open');
    const archiveOpen = archiveOverlay && archiveOverlay.classList.contains('is-open');
    document.body.classList.toggle('is-locked', Boolean(viewerOpen || archiveOpen));
  }

  function trapFocus(event, container) {
    const focusable = $$('button:not(:disabled), a[href], video[controls], input, select, textarea, [tabindex="0"]', container)
      .filter((el) => !el.hidden && el.offsetParent !== null && !el.closest('[aria-hidden="true"]'));
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function openArchive(trigger) {
    if (!archiveOverlay) return;
    archiveTrigger = trigger || document.activeElement;

    if (!archiveRendered) {
      renderArchive('all');
      archiveRendered = true;
    }

    archiveOverlay.classList.add('is-open');
    archiveOverlay.setAttribute('aria-hidden', 'false');
    pageRegions.forEach((region) => { region.inert = true; });
    syncScrollLock();
    if (archiveClose) archiveClose.focus({ preventScroll: true });

    try {
      history.pushState({ sledgeArchive: true }, '');
    } catch (error) {
      /* history may be unavailable in sandboxed contexts */
    }
  }

  function closeArchive(fromHistory) {
    if (!archiveOverlay || !archiveOverlay.classList.contains('is-open')) return;

    archiveOverlay.classList.remove('is-open');
    archiveOverlay.setAttribute('aria-hidden', 'true');
    pageRegions.forEach((region) => { region.inert = false; });
    syncScrollLock();

    if (!fromHistory && history.state && history.state.sledgeArchive) {
      history.back();
    }

    if (archiveTrigger && typeof archiveTrigger.focus === 'function') {
      archiveTrigger.focus({ preventScroll: true });
    }
  }

  window.addEventListener('popstate', () => {
    if (archiveOverlay && archiveOverlay.classList.contains('is-open')) closeArchive(true);
  });

  if (archiveOpenBtn && archiveOverlay) {
    archiveOpenBtn.addEventListener('click', () => openArchive(archiveOpenBtn));
    if (archiveClose) archiveClose.addEventListener('click', () => closeArchive(false));
    if (archiveBackdrop) archiveBackdrop.addEventListener('click', () => closeArchive(false));

    archiveOverlay.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeArchive(false);
      } else if (event.key === 'Tab') {
        trapFocus(event, archiveOverlay);
      }
    });
  }

  /* ============================================================
     WORK · TYPOGRAPHIC INDEX
     ============================================================ */
  const indexList = $('#indexList');
  const indexPreviewImg = $('#indexPreviewImg');
  const indexPlaceholder = $('#indexPreviewPlaceholder');
  const indexPlaceholderType = $('#indexPreviewType');
  const indexPlaceholderTitle = $('#indexPreviewTitle');
  const indexCounter = $('#indexCounter');
  const indexCat = $('#indexPreviewCat');
  const indexOpenBtn = $('#indexOpenBtn');
  const narrowViewport = window.matchMedia('(max-width: 900px)');

  const itemTypeLabel = (item) => (item.type === 'video' ? 'Video' : 'Image');

  let activeIndex = 0;
  let indexRows = [];

  function placeholderMarkup(item) {
    return `<span class="index__placeholder-mark" aria-hidden="true"></span>
      <span class="index__placeholder-type">${escapeHTML(item.label)} · ${itemTypeLabel(item)}</span>
      <span class="index__placeholder-title">${escapeHTML(item.title)}</span>`;
  }

  function selectIndexItem(i) {
    const item = indexItems[i];
    if (!item) return;
    activeIndex = i;

    indexRows.forEach((row, j) => {
      const active = j === i;
      row.classList.toggle('is-active', active);
      const button = $('.index-row__btn', row);
      if (button) button.setAttribute('aria-pressed', String(active));
    });

    if (indexCounter) indexCounter.textContent = `${pad2(i + 1)} / ${pad2(indexItems.length)}`;
    if (indexCat) indexCat.textContent = `${item.label} · ${itemTypeLabel(item)}`;
    if (indexOpenBtn) indexOpenBtn.setAttribute('aria-label', `Open project: ${item.title}`);

    if (item.type === 'video') {
      if (indexPreviewImg) {
        indexPreviewImg.hidden = true;
        indexPreviewImg.removeAttribute('src');
      }
      if (indexPlaceholder) indexPlaceholder.hidden = false;
      if (indexPlaceholderType) indexPlaceholderType.textContent = `${item.label} · Video`;
      if (indexPlaceholderTitle) indexPlaceholderTitle.textContent = item.title;
    } else {
      if (indexPlaceholder) indexPlaceholder.hidden = true;
      if (indexPreviewImg) {
        indexPreviewImg.hidden = false;
        if (indexPreviewImg.getAttribute('src') !== item.image) {
          indexPreviewImg.src = item.image;
          indexPreviewImg.alt = `${item.title} — ${item.label} by SLEDGE`;
        }
      }
    }

    const row = indexRows[i];
    if (row && narrowViewport.matches) {
      const inlineImg = $('.index-row__inline-media img', row);
      if (inlineImg && !inlineImg.getAttribute('src')) inlineImg.src = inlineImg.dataset.src;
    }
  }

  function renderIndex() {
    if (!indexList) return;

    indexList.innerHTML = indexItems.map((item, i) => {
      const inlineMedia = item.type === 'video'
        ? `<span class="index-row__inline-media">${placeholderMarkup(item)}</span>`
        : `<span class="index-row__inline-media"><img alt="" loading="lazy" decoding="async" data-src="${item.image}" /></span>`;

      return `<li class="index-row" data-index="${i}">
        <button type="button" class="index-row__btn" aria-pressed="false">
          <span class="index-row__num">${pad2(i + 1)}</span>
          <span class="index-row__title">${escapeHTML(item.title)}</span>
          <span class="index-row__meta">${escapeHTML(item.label)} · ${itemTypeLabel(item)}</span>
          <span class="index-row__arrow" aria-hidden="true"></span>
        </button>
        <div class="index-row__inline">
          ${inlineMedia}
          <button type="button" class="index-row__open">Open project <span aria-hidden="true">↗</span></button>
        </div>
      </li>`;
    }).join('');

    indexRows = $$('.index-row', indexList);

    indexRows.forEach((row, i) => {
      const button = $('.index-row__btn', row);
      const openButton = $('.index-row__open', row);

      button.addEventListener('click', () => selectIndexItem(i));
      button.addEventListener('mouseenter', () => selectIndexItem(i));
      button.addEventListener('focus', () => selectIndexItem(i));
      openButton.addEventListener('click', () => openViewer(indexItems, i, openButton));
    });

    if (indexOpenBtn) {
      indexOpenBtn.addEventListener('click', () => openViewer(indexItems, activeIndex, indexOpenBtn));
    }

    selectIndexItem(0);
  }

  /* ============================================================
     WORK · EXHIBITION WALL
     ============================================================ */
  const exhibitionWall = $('#exhibitionWall');
  const exhibitionProgress = $('#exhibitionProgress');
  const exhibitionPrev = $('#exhibitionPrev');
  const exhibitionNext = $('#exhibitionNext');

  let exhibitionActive = 0;

  function updateExhibitionControls() {
    if (exhibitionProgress) {
      exhibitionProgress.textContent = `${pad2(exhibitionActive + 1)} / ${pad2(exhibitionItems.length)}`;
    }
    if (exhibitionPrev) exhibitionPrev.disabled = exhibitionActive <= 0;
    if (exhibitionNext) exhibitionNext.disabled = exhibitionActive >= exhibitionItems.length - 1;
  }

  function nearestExhibitionPanel() {
    const panels = $$('.panel', exhibitionWall);
    const left = exhibitionWall.scrollLeft;
    let best = 0;
    let bestDistance = Infinity;
    panels.forEach((panel, i) => {
      const distance = Math.abs(panel.offsetLeft - left);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    });
    return best;
  }

  function goToExhibitionPanel(i) {
    const panels = $$('.panel', exhibitionWall);
    const panel = panels[i];
    if (!panel) return;
    exhibitionActive = i;
    updateExhibitionControls();
    exhibitionWall.scrollTo({
      left: panel.offsetLeft,
      behavior: reduceMotion.matches ? 'auto' : 'smooth'
    });
  }

  function renderExhibition() {
    if (!exhibitionWall) return;

    exhibitionWall.innerHTML = exhibitionItems.map((item, i) => {
      const media = item.type === 'video'
        ? `<span class="panel__video"><span class="panel__play" aria-hidden="true"></span><span class="panel__video-label">Video edit</span></span>`
        : `<img src="${item.image}" alt="" loading="lazy" decoding="async" />`;

      return `<button type="button" class="panel" data-index="${i}" style="--ratio:${item.ratio}">
        <span class="panel__frame">${media}<span class="panel__index">${pad2(i + 1)}</span></span>
        <span class="panel__meta">
          <span class="panel__title">${escapeHTML(item.title)}</span>
          <span class="panel__cat">${escapeHTML(item.label)}</span>
        </span>
      </button>`;
    }).join('');

    $$('.panel', exhibitionWall).forEach((panel) => {
      panel.addEventListener('click', () => openViewer(exhibitionItems, Number(panel.dataset.index), panel));
    });

    exhibitionWall.addEventListener('scroll', () => {
      const i = nearestExhibitionPanel();
      if (i !== exhibitionActive) {
        exhibitionActive = i;
        updateExhibitionControls();
      }
    }, { passive: true });

    if (exhibitionPrev) {
      exhibitionPrev.addEventListener('click', () => goToExhibitionPanel(Math.max(0, exhibitionActive - 1)));
    }
    if (exhibitionNext) {
      exhibitionNext.addEventListener('click', () => goToExhibitionPanel(Math.min(exhibitionItems.length - 1, exhibitionActive + 1)));
    }

    updateExhibitionControls();
  }

  renderIndex();
  renderExhibition();

  /* ============================================================
     UNIFIED PROJECT VIEWER
     ============================================================ */
  const viewer = $('#projectViewer');
  const viewerBackdrop = $('#viewerBackdrop');
  const viewerClose = $('#viewerClose');
  const viewerPrev = $('#viewerPrev');
  const viewerNext = $('#viewerNext');
  const viewerCounter = $('#viewerCounter');
  const viewerImage = $('#viewerImage');
  const viewerVideo = $('#viewerVideo');
  const viewerTitle = $('#viewerTitle');
  const viewerCat = $('#viewerCat');
  const viewerDesc = $('#viewerDesc');

  let viewerItems = [];
  let viewerIndex = 0;
  let lastFocused = null;

  function stopViewerVideo() {
    if (!viewerVideo) return;
    viewerVideo.pause();
    viewerVideo.removeAttribute('src');
    viewerVideo.load();
    viewerVideo.hidden = true;
  }

  function populateViewer() {
    const item = viewerItems[viewerIndex];
    if (!item) return;

    viewerCounter.textContent = `${pad2(viewerIndex + 1)} / ${pad2(viewerItems.length)}`;
    viewerTitle.textContent = item.title;
    viewerCat.textContent = item.label;
    viewerDesc.textContent = item.description || '';
    viewerPrev.disabled = viewerItems.length < 2;
    viewerNext.disabled = viewerItems.length < 2;

    if (item.type === 'video') {
      viewerImage.hidden = true;
      viewerImage.removeAttribute('src');
      viewerVideo.hidden = false;
      viewerVideo.src = item.video;
      viewerVideo.load();
    } else {
      stopViewerVideo();
      viewerImage.hidden = false;
      viewerImage.src = item.image;
      viewerImage.alt = `${item.title} — ${item.label} by SLEDGE`;
    }
  }

  function openViewer(items, index, trigger) {
    if (!viewer) return;
    viewerItems = items;
    viewerIndex = index;
    lastFocused = trigger || document.activeElement;

    populateViewer();

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;

    viewer.classList.add('is-open');
    viewer.setAttribute('aria-hidden', 'false');
    syncScrollLock();
    viewerClose.focus();
  }

  function closeViewer() {
    if (!viewer || !viewer.classList.contains('is-open')) return;
    stopViewerVideo();
    viewer.classList.remove('is-open');
    viewer.setAttribute('aria-hidden', 'true');
    syncScrollLock();
    document.body.style.paddingRight = '';

    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus({ preventScroll: true });
    }
  }

  function stepViewer(direction) {
    if (viewerItems.length < 2) return;
    viewerIndex = (viewerIndex + direction + viewerItems.length) % viewerItems.length;
    populateViewer();
  }

  if (viewer) {
    viewerClose.addEventListener('click', closeViewer);
    viewerBackdrop.addEventListener('click', closeViewer);
    viewerPrev.addEventListener('click', () => stepViewer(-1));
    viewerNext.addEventListener('click', () => stepViewer(1));

    document.addEventListener('keydown', (event) => {
      if (!viewer.classList.contains('is-open')) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeViewer();
      } else if (event.key === 'ArrowLeft' && event.target !== viewerVideo) {
        event.preventDefault();
        stepViewer(-1);
      } else if (event.key === 'ArrowRight' && event.target !== viewerVideo) {
        event.preventDefault();
        stepViewer(1);
      } else if (event.key === 'Tab') {
        trapFocus(event, viewer);
      }
    });
  }

  /* ============================================================
     CONTACT FORM (EmailJS integration preserved)
     ============================================================ */
  const contactForm = $('#contactForm');
  const submitBtn = $('#submitBtn');
  const formStatus = $('#formStatus');

  if (typeof emailjs !== 'undefined') {
    emailjs.init('Ee01GHui5AzXAk013');
  }

  if (contactForm) {
    const fields = {
      name: {
        el: $('#name'),
        error: $('#nameError'),
        validate: (value) => value.trim().length >= 2 ? '' : 'Please enter your name.'
      },
      email: {
        el: $('#email'),
        error: $('#emailError'),
        validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? '' : 'Please enter a valid email address.'
      },
      message: {
        el: $('#message'),
        error: $('#messageError'),
        validate: (value) => value.trim().length >= 10 ? '' : 'Please add a little more detail (at least 10 characters).'
      }
    };

    function validateField(key) {
      const field = fields[key];
      const message = field.validate(field.el.value);
      const wrapper = field.el.closest('.field');

      wrapper.classList.toggle('has-error', Boolean(message));
      field.el.setAttribute('aria-invalid', message ? 'true' : 'false');
      field.error.textContent = message;
      return !message;
    }

    function validateForm() {
      return Object.keys(fields).map(validateField).every(Boolean);
    }

    Object.keys(fields).forEach((key) => {
      const field = fields[key];
      field.el.addEventListener('blur', () => validateField(key));
      field.el.addEventListener('input', () => {
        if (field.el.closest('.field').classList.contains('has-error')) validateField(key);
      });
    });

    function showStatus(type, html) {
      formStatus.className = `form__status is-visible is-${type}`;
      formStatus.innerHTML = html;
    }

    function hideStatus() {
      formStatus.className = 'form__status';
      formStatus.innerHTML = '';
    }

    function setLoading(loading) {
      submitBtn.disabled = loading;
      submitBtn.classList.toggle('is-loading', loading);
      const label = $('.btn__label', submitBtn);
      if (label) label.textContent = loading ? 'Sending…' : 'Send message';
    }

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      hideStatus();

      if (!validateForm()) {
        const firstError = $('.field.has-error input, .field.has-error textarea', contactForm);
        if (firstError) firstError.focus();
        return;
      }

      if (typeof emailjs === 'undefined') {
        showStatus('error', 'The form service could not load. Please email me directly at <a href="mailto:mhdurrabrehan@gmail.com">mhdurrabrehan@gmail.com</a>.');
        return;
      }

      setLoading(true);

      const templateParams = {
        from_name: fields.name.el.value.trim(),
        from_email: fields.email.el.value.trim(),
        service_type: $('#service').value || 'Not specified',
        message: fields.message.el.value.trim(),
        to_email: 'mhdurrabrehan@gmail.com'
      };

      try {
        await emailjs.send('service_ywaqy2t', 'template_6v65k8s', templateParams);
        showStatus('success', 'Message sent. Thank you — I\'ll get back to you as soon as I can.');
        contactForm.reset();
        Object.keys(fields).forEach((key) => {
          fields[key].el.closest('.field').classList.remove('has-error');
          fields[key].error.textContent = '';
          fields[key].el.removeAttribute('aria-invalid');
        });
      } catch (error) {
        console.error('EmailJS submission failed:', error);
        showStatus('error', 'Something went wrong sending the message. Please try again, or email me directly at <a href="mailto:mhdurrabrehan@gmail.com">mhdurrabrehan@gmail.com</a>.');
      } finally {
        setLoading(false);
      }
    });
  }

  /* ---------- Initial scroll state ---------- */
  onScroll();
})();
