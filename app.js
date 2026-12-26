/* ==========================================================================
   Broke Lah!: Heartland Sim (https://brokelah.com)
   Interactive Website Engine, Light Switch, Singlish/EN Switcher,
   450W Multi-Pot Sandbox, Real SG Voice Audition, FairValue Receipt Studio,
   Community Board & KAS Admin Monitored Beta Intake
   ========================================================================== */
(() => {
  'use strict';

  const SITE_CONFIG = {
    brandSlug: 'broke-lah',
    domain: 'brokelah.com',
    supportEmail: 'brokelah@kasstudio.id',
    inquiryEndpoint: 'https://admin.kasstudio.id/api/public/inquiries',
    inquiryFallbackEndpoint: 'https://kas-admin.vercel.app/api/public/inquiries',
    privacyConsentVersion: 'pdpa-uupdp-2026.12',
    audioBase: '/play/game/audio/sg',
  };

  async function postInquiryPayload(payload) {
    const endpoints = [SITE_CONFIG.inquiryEndpoint, SITE_CONFIG.inquiryFallbackEndpoint];
    let lastErr = new Error('Inquiry endpoint unreachable');
    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        return data;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  }

  let voiceMode = 'sg'; // 'sg' = Authentic Singlish | 'en' = Standard SG English
  let activeVoiceAudio = null;
  let activeVoiceBtn = null;
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSynthBlip(freq = 540, dur = 0.06, type = 'triangle', vol = 0.08) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Ignore WebAudio gesture blocks
    }
  }

  function playSfx(file, fallbackFreq = 520) {
    try {
      const a = new Audio(`${SITE_CONFIG.audioBase}/sfx/${file}`);
      a.volume = 0.65;
      a.play().catch(() => playSynthBlip(fallbackFreq, 0.07));
    } catch {
      playSynthBlip(fallbackFreq, 0.07);
    }
  }

  function stopActiveVoice() {
    if (activeVoiceAudio) {
      try {
        activeVoiceAudio.pause();
        activeVoiceAudio.currentTime = 0;
      } catch {
        // ignore
      }
      activeVoiceAudio = null;
    }
    if (activeVoiceBtn) {
      activeVoiceBtn.classList.remove('is-playing');
      const label = activeVoiceBtn.dataset.idleLabel;
      if (label) activeVoiceBtn.textContent = label;
      activeVoiceBtn = null;
    }
  }

  function playVoiceClip(file, btn, toastMsg, badge = 'SG') {
    if (btn && activeVoiceBtn === btn) {
      stopActiveVoice();
      return;
    }
    stopActiveVoice();
    // Mute the hero trailer if it is playing with sound so voices never overlap
    const trailerVid = document.getElementById('hero-trailer-video');
    const trailerBtn = document.getElementById('btn-trailer-sound');
    if (trailerVid && !trailerVid.muted) {
      trailerVid.muted = true;
      if (trailerBtn) {
        trailerBtn.classList.remove('is-unmuted');
        trailerBtn.setAttribute('aria-pressed', 'false');
        trailerBtn.textContent = '🔇 Tap for Voice';
      }
    }
    if (toastMsg) showToast(toastMsg, badge);
    try {
      const a = new Audio(`${SITE_CONFIG.audioBase}/vo/${file}`);
      a.volume = 0.92;
      activeVoiceAudio = a;
      if (btn) {
        if (!btn.dataset.idleLabel) btn.dataset.idleLabel = btn.textContent.trim();
        btn.classList.add('is-playing');
        btn.textContent = 'Playing Voice... (Tap to Stop)';
        activeVoiceBtn = btn;
      }
      a.addEventListener('ended', stopActiveVoice);
      a.addEventListener('error', stopActiveVoice);
      a.play().catch(() => {
        stopActiveVoice();
        playSynthBlip(620, 0.08);
      });
    } catch {
      stopActiveVoice();
    }
  }

  /* ------------------------------------------------------------------------
     Auntie Helen Corridor Toast
     ------------------------------------------------------------------------ */
  const toastEl = document.getElementById('auntie-toast');
  const toastBadge = document.getElementById('auntie-toast-badge');
  const toastText = document.getElementById('auntie-toast-text');
  let toastTimer = null;

  function showToast(msg, badge = 'AH') {
    if (!toastEl || !toastText || !toastBadge) return;
    toastBadge.textContent = badge;
    toastText.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 3600);
  }

  /* ------------------------------------------------------------------------
     Live SGT (UTC+8) Daily Sprint Code (#BLH-YYMMDD)
     ------------------------------------------------------------------------ */
  function getTodaySgtCode() {
    const now = new Date();
    const sgtMs = now.getTime() + 8 * 60 * 60 * 1000;
    const d = new Date(sgtMs);
    const yy = String(d.getUTCFullYear()).slice(-2);
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `#BLH-${yy}${mm}${dd}`;
  }

  const dailyCodeEl = document.getElementById('daily-sprint-code');
  const todayCode = getTodaySgtCode();
  if (dailyCodeEl) dailyCodeEl.textContent = todayCode;

  /* ------------------------------------------------------------------------
     Mobile Nav Drawer & Scroll Spy
     ------------------------------------------------------------------------ */
  const mobileNavBtn = document.getElementById('btn-mobile-nav');
  const mobileNavDrawer = document.getElementById('mobile-nav-drawer');
  if (mobileNavBtn && mobileNavDrawer) {
    mobileNavBtn.addEventListener('click', () => {
      const open = !mobileNavDrawer.hidden;
      mobileNavDrawer.hidden = open;
      mobileNavBtn.setAttribute('aria-expanded', String(!open));
    });
    mobileNavDrawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        mobileNavDrawer.hidden = true;
        mobileNavBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ------------------------------------------------------------------------
     Header Room Light Switch (Daylight Kopitiam <-> Midnight Blk 404)
     Also syncs -35W live to the 450W Multi-Pot Sandbox!
     ------------------------------------------------------------------------ */
  const lightBtn = document.getElementById('btn-light-switch');
  const lightLabel = document.getElementById('light-switch-label');
  let roomLightOn = true;

  function applyTheme(isNight, announce = false) {
    roomLightOn = !isNight;
    document.documentElement.dataset.theme = isNight ? 'night' : 'day';
    if (lightBtn) {
      lightBtn.classList.toggle('is-night', isNight);
      lightBtn.setAttribute('aria-pressed', String(isNight));
    }
    if (lightLabel) {
      lightLabel.textContent = isNight
        ? voiceMode === 'sg'
          ? 'Lights OFF (-45W)'
          : 'Stealth Dark'
        : voiceMode === 'sg'
          ? 'Room Light ON'
          : 'Daylight';
    }
    if (announce) {
      playSfx('broco_switch_click.m4a', isNight ? 320 : 620);
      showToast(
        isNight
          ? voiceMode === 'sg'
            ? 'Lights off! Auntie Helen thinks you sleeping, saved 45W on your sub-meter!'
            : 'Room light switched off, saved 45W on your Blk 404 sub-meter.'
          : voiceMode === 'sg'
            ? 'Lights back on lah! Watch your 450W SP sub-meter.'
            : 'Kopitiam Daylight restored. Watch the 450W sub-meter load.',
        'AH'
      );
    }
    updatePotUi();
  }

  if (lightBtn) {
    lightBtn.addEventListener('click', () => {
      const nextNight = document.documentElement.dataset.theme !== 'night';
      applyTheme(nextNight, true);
    });
  }

  /* ------------------------------------------------------------------------
     Singlish <-> Standard SG English Live Mode Switcher
     ------------------------------------------------------------------------ */
  const voiceModeBtn = document.getElementById('btn-voice-mode');
  function applyVoiceMode(mode, announce = false) {
    voiceMode = mode;
    document.querySelectorAll('[data-sg][data-en]').forEach((el) => {
      const txt = mode === 'sg' ? el.getAttribute('data-sg') : el.getAttribute('data-en');
      if (txt !== null) el.textContent = txt;
    });
    if (voiceModeBtn) {
      voiceModeBtn.textContent = mode === 'sg' ? 'SG: Singlish' : 'SG: English';
      voiceModeBtn.setAttribute('aria-pressed', String(mode === 'en'));
    }
    applyTheme(document.documentElement.dataset.theme === 'night', false);
    if (announce) {
      playSynthBlip(mode === 'sg' ? 660 : 540, 0.06);
      showToast(
        mode === 'sg'
          ? 'Switched to Singlish mode, steady pom pi pi!'
          : 'Switched to Standard Singapore English mode.',
        'SG'
      );
    }
  }

  if (voiceModeBtn) {
    voiceModeBtn.addEventListener('click', () => {
      applyVoiceMode(voiceMode === 'sg' ? 'en' : 'sg', true);
    });
  }

  /* ------------------------------------------------------------------------
     Hero Looping Gameplay Trailer Sound Control
     ------------------------------------------------------------------------ */
  const heroTrailer = document.getElementById('hero-trailer-video');
  const heroSoundBtn = document.getElementById('btn-trailer-sound');

  if (heroTrailer) {
    // Ensure muted autoplay kicks off smoothly across Safari/Chrome/iOS WebKit
    heroTrailer.muted = true;
    heroTrailer.play().catch(() => {});
  }

  if (heroTrailer && heroSoundBtn) {
    heroSoundBtn.addEventListener('click', () => {
      const nextUnmuted = heroTrailer.muted;
      if (nextUnmuted) {
        stopActiveVoice();
        heroTrailer.muted = false;
        heroTrailer.volume = 0.85;
        heroTrailer.play().catch(() => {});
        heroSoundBtn.classList.add('is-unmuted');
        heroSoundBtn.setAttribute('aria-pressed', 'true');
        heroSoundBtn.textContent = '🔊 Voice ON';
        showToast('Trailer voice ON, hear Uncle Lim & Blk 404 live!', 'VO');
      } else {
        heroTrailer.muted = true;
        heroSoundBtn.classList.remove('is-unmuted');
        heroSoundBtn.setAttribute('aria-pressed', 'false');
        heroSoundBtn.textContent = '🔇 Tap for Voice';
      }
    });
  }

  /* ------------------------------------------------------------------------
     Daily Loop Explorer (#gameplay)
     ------------------------------------------------------------------------ */
  const LOOP_DATA = [
    {
      src: '/assets/screenshots/screenshot-1-payday.jpg',
      caption: '18:15 MRT Exit, Dodge S$7 bubble tea, office kopi & guard your locked SimplyGo fare.',
    },
    {
      src: '/assets/screens/screen-market.jpg',
      caption: 'Uncle Lim #01-18 & FairValue 24H, Chase yellow-tag deals, CDC -50% vouchers & Chop Card perks.',
    },
    {
      src: '/assets/screens/screen-kitchen.jpg',
      caption: 'Blk 404 Common Room B, Pack the 5x4 fridge around Bryan’s tubs & cook under 450W.',
    },
    {
      src: '/assets/screenshots/screenshot-7-night.jpg',
      caption: '23:44 Night WhatsApp, Swat ScamShield alerts, reply Mum’s voice notes & hold 1s when Auntie Helen knocks.',
    },
    {
      src: '/assets/screenshots/screenshot-5-receipt.jpg',
      caption: '1st of the Month, Survive Day 20–30 and print your shareable FairValue Survival Receipt!',
    },
  ];

  const loopImg = document.getElementById('loop-screen-img');
  const loopCaption = document.getElementById('loop-screen-caption');
  document.querySelectorAll('.loop-tab').forEach((tab, idx) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.loop-tab').forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      const d = LOOP_DATA[idx] || LOOP_DATA[0];
      if (loopImg) {
        loopImg.src = d.src;
        loopImg.alt = d.caption;
      }
      if (loopCaption) loopCaption.textContent = d.caption;
      playSynthBlip(520 + idx * 45, 0.05);
    });
  });

  /* ------------------------------------------------------------------------
     Interactive 450W Multi-Pot Cooking Sandbox (#cook-toy)
     ------------------------------------------------------------------------ */
  const TOY_INGREDIENTS = [
    { id: 'beras', name: 'Jasmine Rice', price: 'S$2.20', watt: 70, color: '#FEF3C7', accent: '#D97706' },
    { id: 'mie', name: 'Instant Maggi', price: 'S$1.20', watt: 65, color: '#FDE68A', accent: '#B45309' },
    { id: 'telur', name: 'Clearance Eggs', price: 'S$1.60', watt: 55, color: '#FFF7ED', accent: '#EA580C' },
    { id: 'tempe', name: 'Tau Kwa (2 pcs)', price: 'S$1.40', watt: 55, color: '#FDE68A', accent: '#92400E' },
    { id: 'tahu', name: 'Silken Tofu', price: 'S$1.30', watt: 50, color: '#F8FAFC', accent: '#64748B' },
    { id: 'bayam', name: 'Uncle Lim Chye Sim', price: 'S$1.50', watt: 45, color: '#DCFCE7', accent: '#15803D' },
    { id: 'sosis', name: 'Chicken Franks', price: 'S$2.40', watt: 75, color: '#FECDD3', accent: '#E11D48' },
    { id: 'sarden', name: 'Tomato Sardines', price: 'S$2.60', watt: 80, color: '#FEE2E2', accent: '#B91C1C' },
    { id: 'pisang', name: 'Cavendish Banana', price: 'S$1.50', watt: 40, color: '#FEF08A', accent: '#CA8A04' },
    { id: 'santan', name: 'Coconut Cream', price: 'S$1.40', watt: 60, color: '#ECFEFF', accent: '#0F766E' },
    { id: 'roti_tawar', name: 'White Sandwich Loaf', price: 'S$2.10', watt: 55, color: '#FEFCE8', accent: '#B45309' },
    { id: 'kopi_sachet', name: '3-in-1 Kopi-O Sachet', price: 'S$2.00', watt: 45, color: '#ECFDF5', accent: '#065F46' },
  ];

  const TOY_RECIPES = [
    {
      key: ['beras', 'mie', 'telur'],
      name: 'Blk 404 Wok-Pot Combo',
      sub: 'Rice + Maggi + Egg, legendary supper club comfort!',
      stats: ['+38 Gut', '+24 Sanity', 'Permanent +5 on 3-item dishes'],
      rarity: 'SUPPER LEGEND',
    },
    {
      key: ['beras', 'tempe', 'telur'],
      name: 'DIY Cai Png Budget Trio',
      sub: 'Rice + Tau Kwa + Egg without paying S$6 at the coffee shop.',
      stats: ['+36 Gut', '+16 Sanity', 'Double protein bonus'],
      rarity: 'HEARTLAND CLASSIC',
    },
    {
      key: ['beras', 'sosis', 'telur'],
      name: 'Blk 404 Supper Franks Rice',
      sub: 'Rice, chicken franks & egg tossed in one 450W pot.',
      stats: ['+35 Gut', '+22 Sanity', '+3 Gut & Sanity combo'],
      rarity: 'SHIOK',
    },
    {
      key: ['beras', 'bayam', 'tempe'],
      name: 'Heartland Greens & Tau Kwa Rice',
      sub: 'Clean, cheap, tastes like home cooking.',
      stats: ['+32 Gut', '+18 Sanity', '+3 Sanity Greens perk'],
      rarity: 'MUM APPROVED',
    },
    {
      key: ['mie', 'santan', 'sosis'],
      name: 'Creamy Laksa-Style Frank Mee',
      sub: 'Coconut cream turns instant noodles into rich laksa broth!',
      stats: ['+34 Gut', '+26 Sanity', '+3 Sanity creamy broth'],
      rarity: 'HIDDEN GEM',
    },
    {
      key: ['mie', 'telur'],
      name: 'Kopitiam Maggi Egg Special',
      sub: 'Crack one egg in, instant mamak upgrade, zero gastric risk!',
      stats: ['+24 Gut', '+12 Sanity', 'Blocks plain-noodle gastric'],
      rarity: 'STAPLE',
    },
    {
      key: ['mie', 'bayam'],
      name: 'Chye Sim Noodle Soup',
      sub: 'Greens inside so Mum stops worrying on WhatsApp.',
      stats: ['+24 Gut', '+10 Sanity', '+3 Gut Greens perk'],
      rarity: 'STAPLE',
    },
    {
      key: ['mie', 'sarden'],
      name: 'Tangy Tomato Sardine Maggi',
      sub: 'Unbeatable 11 PM rainy-night supper in Room B.',
      stats: ['+28 Gut', '+16 Sanity', 'Neutralizes gastric'],
      rarity: 'SUPPER HIT',
    },
    {
      key: ['beras', 'sarden'],
      name: 'Tomato Sardine Comfort Rice',
      sub: 'Tangy kopitiam comfort that tastes like Payday.',
      stats: ['+30 Gut', '+18 Sanity', '+5 Sanity Sardine buff'],
      rarity: 'PAYDAY VIBES',
    },
    {
      key: ['beras', 'santan'],
      name: 'Fragrant Coconut Lemak Rice',
      sub: 'DIY Nasi Lemak rice right inside your bedroom multi-pot!',
      stats: ['+28 Gut', '+18 Sanity', '+3 Sanity Coconut perk'],
      rarity: 'AROMATIC',
    },
    {
      key: ['pisang', 'santan'],
      name: 'Warm Coconut Pengat Pisang',
      sub: 'Classic Nonya sweet coconut banana dessert, beats S$7 BBT!',
      stats: ['+22 Gut', '+24 Sanity', 'Resists bubble-tea FOMO'],
      rarity: 'DESSERT',
    },
    {
      key: ['santan', 'tahu', 'tempe'],
      name: 'Lemak Curry Tofu & Tau Kwa',
      sub: 'Rich coconut gravy that tastes straight out of Mum’s kitchen.',
      stats: ['+34 Gut', '+20 Sanity', '+4 Gut Coconut gravy'],
      rarity: 'HEARTLAND CLASSIC',
    },
    {
      key: ['tahu', 'tempe'],
      name: 'Braised Soy Tau Kwa & Tofu',
      sub: 'Most wallet-friendly soy protein duo in the heartlands.',
      stats: ['+24 Gut', '+10 Sanity', '+4 Gut soy boost'],
      rarity: 'BUDGET PRO',
    },
    {
      key: ['beras', 'pisang'],
      name: 'Warm Soothing Banana Congee',
      sub: 'Gentle on the stomach when gastric flares up.',
      stats: ['+26 Gut', '+12 Sanity', '+5 Gut relief'],
      rarity: 'COMFORT',
    },
    {
      key: ['mie'],
      name: 'Plain Midnight Maggi',
      sub: 'Day-28 survival classic, eat 4 days straight and hello Polyclinic!',
      stats: ['+14 Gut', '+4 Sanity', 'Watch gastric streak!'],
      rarity: 'SURVIVAL',
    },
    {
      key: ['kopi_sachet', 'santan'],
      name: 'Creamy Coconut Kopi-C',
      sub: 'Kopi-O simmered with rich coconut cream, beats S$6.50 CBD latte!',
      stats: ['+14 Gut', '+24 Sanity', '+4 Sanity Kopitiam brew'],
      rarity: 'KOPITIAM HIT',
    },
    {
      key: ['kopi_sachet', 'roti_tawar'],
      name: 'Dawn Kopi-O Bread Dip',
      sub: 'Fluffy white loaf dunked straight into steaming dark Kopi-O!',
      stats: ['+24 Gut', '+22 Sanity', 'True Heartland Breakfast'],
      rarity: 'COMFORT',
    },
    {
      key: ['beras', 'telur', 'kecap'],
      name: 'Butter Soy Garlic Egg Rice',
      sub: 'NEW v1.4.1 • Hot rice, egg & sweet dark soy smelling shiok down the corridor!',
      stats: ['+28 Gut', '+25 Sanity', 'Top Community Vote'],
      rarity: 'NEW v1.4.1',
    },
    {
      key: ['mie', 'bawang_cabe', 'kecap'],
      name: 'Spicy Dark-Soy Maggi Goreng',
      sub: 'NEW v1.4.1 • Wok-style instant noodles with chili padi and sweet dark soy!',
      stats: ['+26 Gut', '+24 Sanity', 'Spicy Wake-Up'],
      rarity: 'NEW v1.4.1',
    },
    {
      key: ['roti_tawar', 'telur'],
      name: 'Kopitiam Folded Egg Toast',
      sub: 'Warm pan-toasted white bread folded around runny yellow-tag eggs.',
      stats: ['+24 Gut', '+16 Sanity', '+3 Sanity Bread perk'],
      rarity: 'KOPITIAM HIT',
    },
    {
      key: ['kopi_sachet'],
      name: 'Midnight OT 3-in-1 Kopi-O',
      sub: 'Solo 1x1 sachet brew under 450W for instant late-night Sanity!',
      stats: ['+8 Gut', '+16 Sanity', 'Solo 45W quick brew'],
      rarity: 'OT FUEL',
    },
  ];

  const DISCOVERY_KEY = 'brokelah_web_toy_discovered_v1';
  let discoveredSet = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(DISCOVERY_KEY) || '[]');
    if (Array.isArray(saved)) discoveredSet = new Set(saved);
  } catch {
    // ignore
  }

  let selectedIngs = ['beras', 'telur'];
  let fanOn = true;
  let potSteamPhase = 0;
  let potJustCooked = false;
  let potTripped = false;

  const ingGrid = document.getElementById('toy-ing-grid');
  const potSlotsEl = document.getElementById('toy-pot-slots');
  const wattPillEl = document.getElementById('toy-watt-pill');
  const needleEl = document.getElementById('toy-needle');
  const fanBtn = document.getElementById('toy-fan-btn');
  const lightIndicator = document.getElementById('toy-light-indicator');
  const potPanelEl = document.getElementById('toy-pot-panel');
  const resultBoxEl = document.getElementById('toy-result-box');
  const recipeNameEl = document.getElementById('toy-recipe-name');
  const recipeDescEl = document.getElementById('toy-recipe-desc');
  const recipeStatsEl = document.getElementById('toy-recipe-stats');
  const discoveryEl = document.getElementById('toy-discovery-count');
  const potCanvas = document.getElementById('toy-pot-canvas');
  const cookBtn = document.getElementById('toy-cook-btn');
  const clearBtn = document.getElementById('toy-clear-btn');

  function drawMiniIngIcon(canvas, ing) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = ing.color;
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 10);
    ctx.fill();
    ctx.strokeStyle = '#16262E';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = ing.accent;
    if (ing.id === 'telur') {
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2 + 1, 9, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF7ED';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 + 2, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
    } else if (ing.id === 'mie') {
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.6;
      for (let y = 13; y <= 27; y += 5) {
        ctx.beginPath();
        ctx.moveTo(10, y);
        ctx.quadraticCurveTo(15, y - 3, 20, y);
        ctx.quadraticCurveTo(25, y + 3, 30, y);
        ctx.stroke();
      }
    } else if (ing.id === 'bayam') {
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(16, 18, 6, 9, -0.35, 0, Math.PI * 2);
      ctx.ellipse(24, 19, 6, 9, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#16262E';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (ing.id === 'sosis') {
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.roundRect(10, 14, 20, 11, 5.5);
      ctx.fill();
      ctx.stroke();
    } else if (ing.id === 'pisang') {
      ctx.strokeStyle = '#CA8A04';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(21, 18, 9, 0.35, 2.35);
      ctx.stroke();
    } else if (ing.id === 'santan') {
      ctx.fillStyle = '#0F766E';
      ctx.beginPath();
      ctx.roundRect(12, 10, 16, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(15, 16, 10, 7);
    } else if (ing.id === 'kopi_sachet') {
      ctx.fillStyle = '#065F46';
      ctx.beginPath();
      ctx.roundRect(11, 10, 18, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(20, 21, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (ing.id === 'roti_tawar') {
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.roundRect(10, 12, 20, 17, [7, 7, 3, 3]);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(11, 12, 18, 16, 5);
      ctx.fill();
      ctx.stroke();
    }
  }

  function computePotWatt() {
    let w = 165; // Multi-Pot base heating element
    if (fanOn) w += 65;
    if (roomLightOn) w += 45;
    selectedIngs.forEach((id) => {
      const ing = TOY_INGREDIENTS.find((i) => i.id === id);
      if (ing) w += ing.watt;
    });
    return w;
  }

  function matchRecipe(ids) {
    if (!ids.length) return null;
    const sorted = [...ids].sort().join('+');
    const exact = TOY_RECIPES.find((r) => [...r.key].sort().join('+') === sorted);
    if (exact) return exact;
    return {
      name: 'Anyhow Chapalang Stir-Pot',
      sub: 'Whatever is left in the HDB fridge goes straight in, still shiok!',
      stats: ['+18 Gut', '+8 Sanity', 'Custom Heartland Combo'],
      rarity: 'FREESTYLE',
    };
  }

  function renderIngGrid() {
    if (!ingGrid) return;
    ingGrid.innerHTML = '';
    TOY_INGREDIENTS.forEach((ing) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = selectedIngs.includes(ing.id);
      btn.className = `ing-btn${isSelected ? ' is-selected' : ''}`;
      btn.setAttribute('aria-pressed', String(isSelected));
      const cv = document.createElement('canvas');
      cv.width = 40;
      cv.height = 40;
      drawMiniIngIcon(cv, ing);
      const meta = document.createElement('span');
      meta.className = 'ing-meta';
      meta.innerHTML = `<strong>${ing.name}</strong><small>${ing.price} • +${ing.watt}W</small>`;
      btn.appendChild(cv);
      btn.appendChild(meta);
      btn.addEventListener('click', () => {
        potJustCooked = false;
        potTripped = false;
        const idx = selectedIngs.indexOf(ing.id);
        if (idx >= 0) {
          selectedIngs.splice(idx, 1);
          playSynthBlip(380, 0.05);
        } else {
          if (selectedIngs.length >= 3) {
            showToast('Multi-Pot max 3 ingredients! Tap a slot to remove one.', 'POT');
            return;
          }
          selectedIngs.push(ing.id);
          playSfx('fridge_tupperware_thock.m4a', 540);
        }
        updatePotUi();
      });
      ingGrid.appendChild(btn);
    });
  }

  function drawPotCanvas() {
    if (!potCanvas) return;
    const ctx = potCanvas.getContext('2d');
    if (!ctx) return;
    const w = potCanvas.width;
    const h = potCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Rising steam wisps
    const steamAlpha = potTripped ? 0.1 : potJustCooked ? 0.65 : 0.34;
    for (let i = 0; i < 4; i++) {
      const px = w * 0.32 + i * 28 + Math.sin(potSteamPhase + i * 1.4) * 7;
      const py = 54 - ((potSteamPhase * 18 + i * 15) % 40);
      ctx.fillStyle = potTripped
        ? `rgba(225, 29, 72, ${steamAlpha})`
        : `rgba(94, 234, 212, ${steamAlpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 9 + (i % 2) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Potty Lah Jade Multi-Pot Body
    ctx.fillStyle = potTripped ? '#9F1239' : '#0F766E';
    ctx.strokeStyle = '#16262E';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(42, 74, w - 84, 78, [12, 12, 34, 34]);
    ctx.fill();
    ctx.stroke();

    // Inner simmering broth rim
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(w / 2, 76, (w - 88) / 2, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = potTripped ? '#334155' : selectedIngs.length ? '#F59E0B' : '#FEF3C7';
    ctx.beginPath();
    ctx.ellipse(w / 2, 77, (w - 104) / 2, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Floating ingredients inside pot
    selectedIngs.forEach((id, idx) => {
      const ing = TOY_INGREDIENTS.find((i) => i.id === id);
      if (!ing) return;
      const ix = w / 2 + (idx - (selectedIngs.length - 1) / 2) * 30;
      const iy = 75 + Math.sin(potSteamPhase * 2 + idx) * 2.5;
      ctx.fillStyle = ing.accent;
      ctx.beginPath();
      ctx.arc(ix, iy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#16262E';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Cute Potty Lah Face on Front Panel
    ctx.fillStyle = '#FFFDF8';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 36, 98, 72, 36, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#16262E';
    if (potTripped) {
      ctx.font = '900 13px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('X   X', w / 2, 116);
      ctx.fillText('450W!', w / 2, 130);
    } else {
      ctx.beginPath();
      ctx.arc(w / 2 - 13, 113, 3.2, 0, Math.PI * 2);
      ctx.arc(w / 2 + 13, 113, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#16262E';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(w / 2, 118, 7, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    // Power LED dot
    ctx.fillStyle = potTripped ? '#E11D48' : '#4ADE80';
    ctx.beginPath();
    ctx.arc(w - 58, 116, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function updatePotUi() {
    renderIngGrid();
    const watt = computePotWatt();
    const isOver = watt > 450;
    const isWarn = watt >= 400 && watt <= 450;

    if (wattPillEl) {
      wattPillEl.textContent = `${watt} / 450W`;
      wattPillEl.className = `watt-pill ${isOver ? 'danger' : isWarn ? 'warn' : 'ok'}`;
    }
    if (needleEl) {
      const clamped = Math.max(0, Math.min(500, watt));
      const deg = -68 + (clamped / 500) * 136;
      needleEl.setAttribute('transform', `rotate(${deg.toFixed(1)} 75 68)`);
    }
    if (fanBtn) {
      fanBtn.classList.toggle('is-on', fanOn);
      fanBtn.setAttribute('aria-pressed', String(fanOn));
      fanBtn.innerHTML = `<span>Standing Fan</span><strong>${fanOn ? 'ON (+65W)' : 'OFF (0W)'}</strong>`;
    }
    if (lightIndicator) {
      lightIndicator.classList.toggle('is-on', roomLightOn);
      lightIndicator.innerHTML = `<span>Room Light</span><strong>${roomLightOn ? 'ON (+45W)' : 'OFF (0W)'}</strong>`;
    }
    if (potSlotsEl) {
      potSlotsEl.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const id = selectedIngs[i];
        const ing = TOY_INGREDIENTS.find((x) => x.id === id);
        const slot = document.createElement('button');
        slot.type = 'button';
        slot.className = `pot-slot${ing ? ' is-filled' : ''}`;
        slot.textContent = ing ? `${ing.name} ×` : `Slot ${i + 1}`;
        if (ing) {
          slot.addEventListener('click', () => {
            selectedIngs.splice(i, 1);
            potJustCooked = false;
            potTripped = false;
            updatePotUi();
          });
        }
        potSlotsEl.appendChild(slot);
      }
    }
    if (discoveryEl) {
      discoveryEl.textContent = `Cookbook Preview: ${discoveredSet.size} / ${TOY_RECIPES.length} Discovered`;
    }
    if (!potJustCooked && !potTripped && recipeNameEl && recipeDescEl && recipeStatsEl && resultBoxEl) {
      resultBoxEl.className = 'recipe-result-box';
      if (!selectedIngs.length) {
        recipeNameEl.textContent = 'Pick 1–3 Heartland Ingredients';
        recipeDescEl.textContent = 'Try Jasmine Rice + Maggi + Eggs for the legendary Blk 404 Wok-Pot Combo!';
        recipeStatsEl.innerHTML = '';
      } else if (isOver) {
        recipeNameEl.textContent = `DANGER: ${watt}W Exceeds 450W Sub-Meter!`;
        recipeDescEl.textContent = 'Switch off the Standing Fan or flip the header Room Light OFF before cooking!';
        recipeStatsEl.innerHTML = '<span class="stat-chip">Tip: Fan (-65W) • Room Light (-45W)</span>';
      } else {
        recipeNameEl.textContent = `Ready to Cook (${selectedIngs.length} item${selectedIngs.length > 1 ? 's' : ''})`;
        recipeDescEl.textContent = 'Tap COOK MULTI-POT to hear Potty Lah sizzle and discover the dish!';
        recipeStatsEl.innerHTML = `<span class="stat-chip">Load: ${watt}/450W Safe</span>`;
      }
    }
    drawPotCanvas();
  }

  if (fanBtn) {
    fanBtn.addEventListener('click', () => {
      fanOn = !fanOn;
      potTripped = false;
      playSfx('broco_switch_click.m4a', fanOn ? 580 : 340);
      updatePotUi();
    });
  }

  if (lightIndicator) {
    lightIndicator.addEventListener('click', () => {
      applyTheme(roomLightOn, true);
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      selectedIngs = [];
      potJustCooked = false;
      potTripped = false;
      playSynthBlip(340, 0.05);
      updatePotUi();
    });
  }

  if (cookBtn) {
    cookBtn.addEventListener('click', () => {
      if (!selectedIngs.length) {
        showToast('Add at least 1 ingredient from the fridge first lah!', 'POT');
        return;
      }
      const watt = computePotWatt();
      if (watt > 450) {
        potTripped = true;
        potJustCooked = false;
        if (potPanelEl) {
          potPanelEl.classList.remove('is-tripped');
          void potPanelEl.offsetWidth;
          potPanelEl.classList.add('is-tripped');
        }
        playSfx('mcb_jeklek_trip.m4a', 140);
        setTimeout(() => playVoiceClip('ibukos_patrol_01.m4a', null, 'BREAKER TRIP! Auntie Helen heard your 450W switch pop!', '450W'), 420);
        if (resultBoxEl && recipeNameEl && recipeDescEl && recipeStatsEl) {
          resultBoxEl.className = 'recipe-result-box is-trip';
          recipeNameEl.textContent = 'BLACKOUT! 450W Sub-Meter Tripped!';
          recipeDescEl.textContent = 'Turn off the Standing Fan (-65W) or flip the top-right Room Light switch (-45W) and cook again!';
          recipeStatsEl.innerHTML = '<span class="stat-chip">Load was ' + watt + 'W</span><span class="stat-chip">Auntie Helen Alerted!</span>';
        }
        drawPotCanvas();
        return;
      }

      const rec = matchRecipe(selectedIngs);
      potJustCooked = true;
      potTripped = false;
      if (rec && rec.rarity !== 'FREESTYLE') {
        discoveredSet.add(rec.name);
        try {
          localStorage.setItem(DISCOVERY_KEY, JSON.stringify([...discoveredSet]));
        } catch {
          // ignore
        }
      }
      playSfx('magiccom_steam_vent.m4a', 720);
      setTimeout(() => playSfx('gajian_ting_chime.m4a', 880), 260);
      if (resultBoxEl && recipeNameEl && recipeDescEl && recipeStatsEl && rec) {
        resultBoxEl.className = 'recipe-result-box is-win';
        recipeNameEl.textContent = `${rec.name} (${rec.rarity})`;
        recipeDescEl.textContent = rec.sub;
        recipeStatsEl.innerHTML = rec.stats.map((s) => `<span class="stat-chip">${s}</span>`).join('');
      }
      showToast(`WOK HEI! Cooked ${rec?.name || 'Supper'} at ${watt}W!`, 'POT');
      updatePotUi();
    });
  }

  setInterval(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    potSteamPhase += 0.14;
    drawPotCanvas();
  }, 90);
  updatePotUi();

  /* ------------------------------------------------------------------------
     Real Natural Singapore Voice Audition Buttons
     ------------------------------------------------------------------------ */
  document.querySelectorAll('[data-voice-clip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const clip = btn.getAttribute('data-voice-clip');
      const line = btn.getAttribute('data-voice-line') || 'Playing Blk 404 Singapore voice sample...';
      const badge = btn.getAttribute('data-voice-badge') || 'VO';
      if (clip) playVoiceClip(clip, btn, line, badge);
    });
  });

  /* ------------------------------------------------------------------------
     Interactive FairValue 24H Thermal Receipt Studio (#receipt)
     ------------------------------------------------------------------------ */
  const receiptCanvas = document.getElementById('demo-receipt-canvas');
  const receiptNameInput = document.getElementById('receipt-player-name');
  const receiptCharSelect = document.getElementById('receipt-char-select');
  const receiptDlBtn = document.getElementById('btn-download-receipt');
  const receiptCopyBtn = document.getElementById('btn-copy-receipt');
  let receiptMode = 'win';

  const RECEIPT_PRESETS = {
    win: {
      verdict: 'PAYDAY SURVIVED!',
      badge: 'STEADY POM PI PI',
      badgeBg: '#0F766E',
      leftCash: 'S$28.40',
      days: '11 / 11 DAYS',
      lines: [
        ['20% CPF + BLK 404 RENT', '-S$1,800.00'],
        ['SIMPLYGO MRT LOCKED', 'S$45.00'],
        ['UNCLE LIM #01-18 CHOPS', '5/5 FREE'],
        ['CDC -50% VOUCHER USED', '-S$4.20'],
        ['450W MULTI-POT DISHES', '11 COOKED'],
        ['AH LONG LOANS TAKEN', 'S$0.00'],
      ],
      quote: '“Salary GIRO in! Time for real zi char tonight.”',
    },
    trip: {
      verdict: '450W BREAKER TRIPPED',
      badge: 'AUNTIE HELEN KNOCKING',
      badgeBg: '#D97706',
      leftCash: 'S$11.80',
      days: 'DAY 27 / 30',
      lines: [
        ['MULTI-POT + FAN + LIGHT', '485W OVER'],
        ['SP SUB-METER REBOOT', '-8% POWER'],
        ['CORRIDOR STEALTH CHECK', 'CAUGHT!'],
        ['MAGGI EGG SPECIALS', '6 COOKED'],
        ['SIMPLYGO MRT RESERVE', 'INTACT'],
        ['AH LONG LOANS TAKEN', 'S$0.00'],
      ],
      quote: '“Forgot to switch off the fan before cooking rice…”',
    },
    broke: {
      verdict: 'WALLET BONE DRY',
      badge: 'S$7 BUBBLE TEA FOMO',
      badgeBg: '#E11D48',
      leftCash: 'S$0.40',
      days: 'DAY 26 / 30',
      lines: [
        ['18:15 MRT EXIT TEMPTATION', '-S$18.90'],
        ['ORCHARD CAFE GROUP ORDER', '-S$24.50'],
        ['SIMPLYGO RESERVE BROKEN', 'WALKED'],
        ['PLAIN MIDNIGHT MAGGI', '4 DAYS'],
        ['BRYAN FRIDGE TAX', 'SPACE FULL'],
        ['PAYDAY STILL FAR', '4 DAYS LEFT'],
      ],
      quote: '“Next run confirm skip the S$7 brown sugar boba lah.”',
    },
  };

  function drawReceipt() {
    if (!receiptCanvas) return;
    const ctx = receiptCanvas.getContext('2d');
    if (!ctx) return;
    const W = receiptCanvas.width;
    const H = receiptCanvas.height;
    const preset = RECEIPT_PRESETS[receiptMode] || RECEIPT_PRESETS.win;
    const playerName = (receiptNameInput?.value || 'RYAN • BLK 404').trim().toUpperCase().slice(0, 20) || 'BLK 404 TENANT';
    const tenantLabel = receiptCharSelect?.value || 'RYAN (CBD EXEC)';

    // Kopitiam jade-slate backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0B272A');
    bg.addColorStop(0.55, '#134E4A');
    bg.addColorStop(1, '#07191C');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Thermal paper with serrated edges
    const padX = 28;
    const topY = 26;
    const paperW = W - padX * 2;
    const paperH = H - 52;

    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.moveTo(padX, topY + 8);
    const teeth = 24;
    const step = paperW / teeth;
    for (let i = 0; i < teeth; i++) {
      ctx.lineTo(padX + i * step + step / 2, topY);
      ctx.lineTo(padX + (i + 1) * step, topY + 8);
    }
    ctx.lineTo(padX + paperW, topY + paperH - 8);
    for (let i = teeth; i > 0; i--) {
      ctx.lineTo(padX + i * step - step / 2, topY + paperH);
      ctx.lineTo(padX + (i - 1) * step, topY + paperH - 8);
    }
    ctx.closePath();
    ctx.fill();

    // Header
    ctx.fillStyle = '#132227';
    ctx.textAlign = 'center';
    ctx.font = '900 18px "Avenir Next", system-ui, sans-serif';
    ctx.fillText('FAIRVALUE 24H • BLK 404', W / 2, topY + 38);
    ctx.font = '700 11px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#4B5D63';
    ctx.fillText(`BROKE LAH! HEARTLAND SIM • ${todayCode}`, W / 2, topY + 56);
    ctx.fillText(`TENANT: ${playerName}`, W / 2, topY + 73);
    ctx.fillText(`CLASS: ${tenantLabel}`, W / 2, topY + 89);

    // Dashed rule
    ctx.strokeStyle = '#94A3B8';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padX + 18, topY + 102);
    ctx.lineTo(padX + paperW - 18, topY + 102);
    ctx.stroke();
    ctx.setLineDash([]);

    // Verdict Stamp
    ctx.fillStyle = preset.badgeBg;
    ctx.beginPath();
    ctx.roundRect(padX + 24, topY + 112, paperW - 48, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 14px "Avenir Next", system-ui, sans-serif';
    ctx.fillText(preset.verdict, W / 2, topY + 134);

    // Line items
    let y = topY + 174;
    ctx.font = '700 11.5px ui-monospace, Menlo, monospace';
    preset.lines.forEach(([k, v]) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1E293B';
      ctx.fillText(k, padX + 20, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = v.startsWith('-') ? '#BE123C' : '#0F766E';
      ctx.fillText(v, padX + paperW - 20, y);
      y += 24;
    });

    // Closing Balance Box
    ctx.strokeStyle = '#16262E';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX + 18, y + 4);
    ctx.lineTo(padX + paperW - 18, y + 4);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#132227';
    ctx.font = '900 14px "Avenir Next", system-ui, sans-serif';
    ctx.fillText(`BALANCE (${preset.days})`, padX + 20, y + 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F766E';
    ctx.font = '900 18px ui-monospace, Menlo, monospace';
    ctx.fillText(preset.leftCash, padX + paperW - 20, y + 29);

    // Quote
    ctx.textAlign = 'center';
    ctx.fillStyle = '#475569';
    ctx.font = 'italic 600 11.5px "Avenir Next", system-ui, sans-serif';
    ctx.fillText(preset.quote, W / 2, y + 60);

    // Barcode bars
    const bx0 = padX + 54;
    const bw = paperW - 108;
    const by = y + 76;
    ctx.fillStyle = '#132227';
    for (let x = 0; x < bw; x += 5) {
      const barW = ((x * 7) % 3) + 1;
      ctx.fillRect(bx0 + x, by, barW, 28);
    }

    ctx.font = '800 10.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#0F766E';
    ctx.fillText('PLAY FREE AT BROKELAH.COM • BY KAS STUDIO', W / 2, by + 44);
  }

  document.querySelectorAll('.mode-pill[data-receipt-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      receiptMode = btn.getAttribute('data-receipt-mode') || 'win';
      document.querySelectorAll('.mode-pill[data-receipt-mode]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      drawReceipt();
      playSfx('udin_stamp_chop.m4a', 580);
    });
  });

  if (receiptNameInput) receiptNameInput.addEventListener('input', drawReceipt);
  if (receiptCharSelect) receiptCharSelect.addEventListener('change', drawReceipt);

  if (receiptDlBtn && receiptCanvas) {
    receiptDlBtn.addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = `broke-lah-receipt-${todayCode.replace('#', '')}.png`;
      link.href = receiptCanvas.toDataURL('image/png');
      link.click();
      showToast('FairValue Survival Receipt PNG saved!', 'PNG');
    });
  }

  if (receiptCopyBtn) {
    receiptCopyBtn.addEventListener('click', async () => {
      const preset = RECEIPT_PRESETS[receiptMode] || RECEIPT_PRESETS.win;
      const txt = `Broke Lah! ${todayCode}, ${preset.verdict} (${preset.leftCash} left in Blk 404). Can you survive 11 days till payday on S$100? Play free: https://brokelah.com/play/`;
      try {
        await navigator.clipboard.writeText(txt);
        showToast('Receipt challenge text copied! Paste into WhatsApp or Threads.', 'COPY');
      } catch {
        showToast(txt, 'SHARE');
      }
    });
  }
  drawReceipt();

  /* ------------------------------------------------------------------------
     Honest KAS Studio Dev Roadmap Notes (#community), Zero Fake Handles/Counts
     ------------------------------------------------------------------------ */
  const DEV_ROADMAP_NOTES = [
    {
      id: 'dev-full-month',
      cat: 'upgrade',
      tag: '30-Day & Endless Mode',
      status: 'LIVE IN v1.4.1',
      title: '30-Day Full Month Mode, Endless & 9:16 Story Cards',
      desc: 'Survive GIRO Day 1 to Day 30, push into Endless Months, earn +25% Savings during Payday Crunch Week, and export 9:16 Story Cards!',
      author: 'KAS Studio • v1.4.1 Update',
      actionLabel: 'Try in Demo',
      href: '/play/',
    },
    {
      id: 'dev-kopi-trio',
      cat: 'recipe',
      tag: 'Multi-Pot Recipe',
      status: 'LIVE IN v1.4.1',
      title: '47 Multi-Pot Dishes, 3 Room B Props & 4 Heartland Skills',
      desc: 'Cook Butter Soy Garlic Egg Rice & Spicy Dark-Soy Maggi Goreng, tap the Bed/Window/Door in Room B, and level up 4 permanent survival skills!',
      author: 'KAS Studio • v1.4.1 Update',
      actionLabel: 'Try in Demo',
      href: '/play/',
    },
    {
      id: 'dev-vault-lotbylot',
      cat: 'event',
      tag: 'Vault & LotByLot SG',
      status: 'LIVE IN v1.4.1',
      title: 'Blk 404 Savings Vault, Co-op & LotByLot SG Exchange',
      desc: 'Park spare cash at +2% daily interest, take a zero-harassment Co-op Advance, and test your nerve on the virtual-points LotByLot SG ticker.',
      author: 'KAS Studio • v1.4.1 Update',
      actionLabel: 'Try in Demo',
      href: '/play/',
    },
    {
      id: 'dev-v13-hawker',
      cat: 'event',
      tag: 'MRT & Night Event',
      status: 'EXPLORING v1.3',
      title: 'Rainy-Night Pasar Malam Ramly Run',
      desc: 'Thinking of adding a pop-up heartland pasar malam night temptation, tell us in the pitch box if you want this next.',
      author: 'KAS Studio • Dev Note',
      actionLabel: 'Back This →',
      pitchPrefill: 'Please add the Rainy-Night Pasar Malam Ramly Run event in v1.3!',
    },
    {
      id: 'dev-v13-milo',
      cat: 'recipe',
      tag: 'Multi-Pot Recipe',
      status: 'EXPLORING v1.3',
      title: 'Late-Night Milo Dinosaur Mug Cake',
      desc: 'Considering a new Bread + Milo steamed mug recipe for exam-week Sanity recovery.',
      author: 'KAS Studio • Dev Note',
      actionLabel: 'Back This →',
      pitchPrefill: 'Please add the Late-Night Milo Dinosaur Mug Cake recipe in v1.3!',
    },
    {
      id: 'dev-v13-aircon',
      cat: 'upgrade',
      tag: 'Blk 404 Upgrade',
      status: 'EXPLORING v1.3',
      title: '1-Hour Aircon Sleep Timer',
      desc: 'Exploring a room upgrade to cool Room B before midnight without triggering Auntie Helen’s patrol.',
      author: 'KAS Studio • Dev Note',
      actionLabel: 'Back This →',
      pitchPrefill: 'Please add the 1-Hour Aircon Sleep Timer upgrade in v1.3!',
    },
  ];

  const ideasGrid = document.getElementById('community-ideas-grid');
  let activeCat = 'all';

  function renderIdeas() {
    if (!ideasGrid) return;
    ideasGrid.innerHTML = '';
    const items = activeCat === 'all' ? DEV_ROADMAP_NOTES : DEV_ROADMAP_NOTES.filter((x) => x.cat === activeCat);
    items.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'idea-card';
      const actionHtml = item.href
        ? `<a class="upvote-btn" href="${item.href}">${item.actionLabel}</a>`
        : `<button type="button" class="upvote-btn" data-prefill="${encodeURIComponent(item.pitchPrefill || '')}">${item.actionLabel}</button>`;
      card.innerHTML = `
        <div class="idea-head">
          <span class="idea-tag">${item.tag}</span>
          <span class="idea-status">${item.status}</span>
        </div>
        <h3>${item.title}</h3>
        <p>${item.desc}</p>
        <div class="idea-foot">
          <span>${item.author}</span>
          ${actionHtml}
        </div>
      `;
      ideasGrid.appendChild(card);
    });

    ideasGrid.querySelectorAll('[data-prefill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const msg = decodeURIComponent(btn.getAttribute('data-prefill') || '');
        const msgBox = document.getElementById('in-idea-msg');
        if (msgBox) {
          msgBox.value = msg;
          msgBox.focus();
          msgBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        playSynthBlip(620, 0.05);
      });
    });
  }

  document.querySelectorAll('.filter-pill[data-cat]').forEach((pill) => {
    pill.addEventListener('click', () => {
      activeCat = pill.getAttribute('data-cat') || 'all';
      document.querySelectorAll('.filter-pill[data-cat]').forEach((p) => {
        p.classList.toggle('is-active', p === pill);
        p.setAttribute('aria-selected', String(p === pill));
      });
      renderIdeas();
    });
  });
  renderIdeas();

  /* ------------------------------------------------------------------------
     KAS Admin Monitored Beta & Idea Proposal Modal (Zero Personal Email)
     ------------------------------------------------------------------------ */
  const modalBackdrop = document.getElementById('site-modal');
  const modalClose = document.getElementById('modal-close');
  const modalKicker = document.getElementById('modal-kicker');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalSlot = document.getElementById('modal-slot');

  function closeModal() {
    if (modalBackdrop) modalBackdrop.classList.add('hidden');
  }

  function openModal({ kicker, title, desc, html }) {
    if (!modalBackdrop || !modalKicker || !modalTitle || !modalDesc || !modalSlot) return;
    modalKicker.textContent = kicker;
    modalTitle.textContent = title;
    modalDesc.textContent = desc;
    modalSlot.innerHTML = html;
    modalBackdrop.classList.remove('hidden');
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  function openBetaModal(platform) {
    const isIos = platform === 'ios_testflight';
    openModal({
      kicker: isIos ? 'IOS TESTFLIGHT • EARLY ACCESS' : 'GOOGLE PLAY • CLOSED BETA',
      title: isIos ? 'Join Broke Lah! on iOS TestFlight' : 'Join Broke Lah! on Android Play',
      desc: isIos
        ? 'Enter your contact email and Apple ID email so KAS Studio can send your personal TestFlight invite.'
        : 'Enter your contact email and Google Play email so KAS Studio can add you to our Singapore Android Closed Beta.',
      html: `
        <form id="beta-intake-form">
          <div class="field-group">
            <label for="beta-name">Your Name / Nickname</label>
            <input id="beta-name" class="text-input" type="text" required placeholder="e.g. Ryan Tan" />
          </div>
          <div class="field-group">
            <label for="beta-email">Primary Contact Email</label>
            <input id="beta-email" class="text-input" type="email" required placeholder="you@example.com" />
          </div>
          <div class="field-group">
            <label for="beta-store-email">${isIos ? 'Apple ID Email (for TestFlight invite)' : 'Google Play Account Email (for Play Closed Testing)'}</label>
            <input id="beta-store-email" class="text-input" type="email" required placeholder="${isIos ? 'apple-id@example.com' : 'play-account@example.com'}" />
          </div>
          <div class="field-group">
            <label for="beta-device">Device Model (Optional)</label>
            <input id="beta-device" class="text-input" type="text" placeholder="${isIos ? 'e.g. iPhone 15 / iPad Air' : 'e.g. Galaxy S24 / Pixel 9'}" />
          </div>
          <label class="consent-row">
            <input id="beta-privacy" type="checkbox" required />
            <span>I agree to KAS Studio processing this request for Broke Lah! beta seat activation under Singapore PDPA 2012 &amp; Indonesia UU PDP (<a href="/privacy.html" style="text-decoration:underline">Privacy Policy</a>).</span>
          </label>
          <label class="consent-row">
            <input id="beta-marketing" type="checkbox" />
            <span>Optional: Send me occasional Broke Lah! launch &amp; major update news (unchecked by default; unsubscribe anytime).</span>
          </label>
          <button type="submit" class="btn-jade btn-full" style="margin-top:8px">Request Beta Invite</button>
          <div id="beta-form-status" class="modal-status hidden"></div>
        </form>
      `,
    });

    const form = document.getElementById('beta-intake-form');
    const statusEl = document.getElementById('beta-form-status');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      const workEmail = document.getElementById('beta-email').value.trim();
      const storeAccountEmail = document.getElementById('beta-store-email').value.trim();
      const payload = {
        gameSlug: SITE_CONFIG.brandSlug,
        category: 'demo_access',
        platform,
        fullName: document.getElementById('beta-name').value.trim(),
        workEmail,
        storeAccountEmail,
        separateStoreEmail: storeAccountEmail.toLowerCase() !== workEmail.toLowerCase(),
        deviceNote: document.getElementById('beta-device').value.trim(),
        marketingOptIn: Boolean(document.getElementById('beta-marketing').checked),
        privacyConsentVersion: SITE_CONFIG.privacyConsentVersion,
        sourceUrl: window.location.href,
        utmSource: 'brokelah.com',
        message: `[${isIos ? 'TestFlight iOS' : 'Beta Android'}] Requested via brokelah.com modal`,
      };
      try {
        const data = await postInquiryPayload(payload);
        statusEl.className = 'modal-status';
        statusEl.classList.remove('hidden');
        statusEl.textContent = `Seat requested (${data.ticketCode || 'Confirmed'})! KAS Studio Desk will email your invite from brokelah@kasstudio.id.`;
        form.reset();
      } catch {
        statusEl.className = 'modal-status is-err';
        statusEl.classList.remove('hidden');
        statusEl.innerHTML = `Could not reach KAS Admin right now. Email your ${isIos ? 'Apple ID' : 'Google Play email'} to <a href="mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent(isIos ? '[TestFlight iOS] Broke Lah! Beta Request' : '[Beta Android] Broke Lah! Beta Request')}" style="text-decoration:underline">${SITE_CONFIG.supportEmail}</a>.`;
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  /* ------------------------------------------------------------------------
     Inline Pre-Launch Beta Form (#inline-beta-form) + Community Form (#inline-idea-form)
     ------------------------------------------------------------------------ */
  let inlinePlatform = 'ios_testflight';
  const inlineStoreLabel = document.getElementById('in-beta-store-label');
  const inlineStoreInput = document.getElementById('in-beta-store');
  document.querySelectorAll('[data-inline-platform]').forEach((pill) => {
    pill.addEventListener('click', () => {
      inlinePlatform = pill.getAttribute('data-inline-platform') || 'ios_testflight';
      document.querySelectorAll('[data-inline-platform]').forEach((p) => {
        p.classList.toggle('is-active', p === pill);
        p.setAttribute('aria-pressed', String(p === pill));
      });
      if (inlineStoreLabel && inlineStoreInput) {
        if (inlinePlatform === 'android_play') {
          inlineStoreLabel.textContent = 'Google Play Email (for Closed Beta)';
          inlineStoreInput.placeholder = 'play-account@example.com';
        } else if (inlinePlatform === 'both') {
          inlineStoreLabel.textContent = 'Apple ID / Google Play Email';
          inlineStoreInput.placeholder = 'store-account@example.com';
        } else {
          inlineStoreLabel.textContent = 'Apple ID Email (for TestFlight)';
          inlineStoreInput.placeholder = 'apple-id@example.com';
        }
      }
      playSynthBlip(560, 0.05);
    });
  });

  const inlineBetaForm = document.getElementById('inline-beta-form');
  const inlineBetaStatus = document.getElementById('in-beta-status');
  inlineBetaForm?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = inlineBetaForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    const workEmail = document.getElementById('in-beta-email').value.trim();
    const storeAccountEmail = document.getElementById('in-beta-store').value.trim();
    const tag = inlinePlatform === 'android_play' ? 'Beta Android' : inlinePlatform === 'both' ? 'TestFlight iOS + Beta Android' : 'TestFlight iOS';
    try {
      const data = await postInquiryPayload({
        gameSlug: SITE_CONFIG.brandSlug,
        category: 'demo_access',
        platform: inlinePlatform,
        fullName: document.getElementById('in-beta-name').value.trim(),
        workEmail,
        storeAccountEmail,
        separateStoreEmail: storeAccountEmail.toLowerCase() !== workEmail.toLowerCase(),
        deviceNote: document.getElementById('in-beta-device').value.trim(),
        marketingOptIn: Boolean(document.getElementById('in-beta-marketing').checked),
        privacyConsentVersion: SITE_CONFIG.privacyConsentVersion,
        sourceUrl: window.location.href,
        utmSource: 'brokelah.com/playtest',
        message: `[${tag}] Inline early-access request from brokelah.com`,
      });
      inlineBetaStatus.className = 'modal-status';
      inlineBetaStatus.classList.remove('hidden');
      inlineBetaStatus.textContent = `You’re in queue (${data.ticketCode || 'Received'})! Watch your inbox for an invite from brokelah@kasstudio.id.`;
      inlineBetaForm.reset();
    } catch {
      inlineBetaStatus.className = 'modal-status is-err';
      inlineBetaStatus.classList.remove('hidden');
      inlineBetaStatus.innerHTML = `Could not reach KAS Admin right now, email <a href="mailto:${SITE_CONFIG.supportEmail}" style="text-decoration:underline">${SITE_CONFIG.supportEmail}</a> with your ${tag} email.`;
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  const inlineIdeaForm = document.getElementById('inline-idea-form');
  const inlineIdeaStatus = document.getElementById('in-idea-status');
  inlineIdeaForm?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = inlineIdeaForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      const data = await postInquiryPayload({
        gameSlug: SITE_CONFIG.brandSlug,
        category: 'support',
        platform: 'web',
        fullName: document.getElementById('in-idea-name').value.trim(),
        workEmail: document.getElementById('in-idea-email').value.trim(),
        marketingOptIn: false,
        privacyConsentVersion: SITE_CONFIG.privacyConsentVersion,
        sourceUrl: window.location.href,
        utmSource: 'brokelah.com/community',
        message: `[Community Pitch] ${document.getElementById('in-idea-msg').value.trim()}`,
      });
      inlineIdeaStatus.className = 'modal-status';
      inlineIdeaStatus.classList.remove('hidden');
      inlineIdeaStatus.textContent = `Steady lah! Pitch logged (${data.ticketCode || 'Received'}) for the next Blk 404 update.`;
      inlineIdeaForm.reset();
    } catch {
      inlineIdeaStatus.className = 'modal-status is-err';
      inlineIdeaStatus.classList.remove('hidden');
      inlineIdeaStatus.innerHTML = `Could not submit right now, email <a href="mailto:${SITE_CONFIG.supportEmail}" style="text-decoration:underline">${SITE_CONFIG.supportEmail}</a>.`;
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  function openIdeaModal() {
    openModal({
      kicker: 'COMMUNITY HEARTLAND BOARD',
      title: 'Propose a Singapore Dish or Blk 404 Event',
      desc: 'Got a classic late-night multi-pot hack or MRT exit temptation? Send it straight to the KAS Studio team.',
      html: `
        <form id="idea-intake-form">
          <div class="field-group">
            <label for="idea-name">Your Name / Handle</label>
            <input id="idea-name" class="text-input" type="text" required placeholder="Your name or social handle" />
          </div>
          <div class="field-group">
            <label for="idea-email">Email (so we can credit you)</label>
            <input id="idea-email" class="text-input" type="email" required placeholder="you@example.com" />
          </div>
          <div class="field-group">
            <label for="idea-text">Your Recipe, Event, or Room Upgrade Idea</label>
            <textarea id="idea-text" class="text-input" rows="4" required placeholder="e.g. Milo + Yellow-Tag Bread steamed mug cake under 450W..."></textarea>
          </div>
          <label class="consent-row">
            <input id="idea-privacy" type="checkbox" required />
            <span>I agree to KAS Studio reviewing my idea under the <a href="/privacy.html" style="text-decoration:underline">Privacy Policy</a>.</span>
          </label>
          <button type="submit" class="btn-primary btn-full" style="margin-top:8px">Send Idea to Blk 404 Desk</button>
          <div id="idea-form-status" class="modal-status hidden"></div>
        </form>
      `,
    });

    const form = document.getElementById('idea-intake-form');
    const statusEl = document.getElementById('idea-form-status');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      const payload = {
        gameSlug: SITE_CONFIG.brandSlug,
        category: 'support',
        platform: 'web',
        fullName: document.getElementById('idea-name').value.trim(),
        workEmail: document.getElementById('idea-email').value.trim(),
        marketingOptIn: false,
        privacyConsentVersion: SITE_CONFIG.privacyConsentVersion,
        sourceUrl: window.location.href,
        utmSource: 'brokelah.com/community',
        message: `[Community Idea] ${document.getElementById('idea-text').value.trim()}`,
      };
      try {
        await postInquiryPayload(payload);
        statusEl.className = 'modal-status';
        statusEl.classList.remove('hidden');
        statusEl.textContent = 'Steady lah! Your idea landed safely at KAS Studio Desk for the next Blk 404 update.';
        form.reset();
      } catch {
        statusEl.className = 'modal-status is-err';
        statusEl.classList.remove('hidden');
        statusEl.innerHTML = `Could not submit right now, email your idea to <a href="mailto:${SITE_CONFIG.supportEmail}" style="text-decoration:underline">${SITE_CONFIG.supportEmail}</a>.`;
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  document.querySelectorAll('[data-open-beta]').forEach((el) => {
    el.addEventListener('click', () => {
      openBetaModal(el.getAttribute('data-open-beta') || 'ios_testflight');
    });
  });

  document.querySelectorAll('[data-open-idea]').forEach((el) => {
    el.addEventListener('click', openIdeaModal);
  });

  /* ------------------------------------------------------------------------
     v1.4.1 Live Weekly Community Vote (?idea= Spotlight) & Blk 404 Spot-Me SOS
     ------------------------------------------------------------------------ */
  const SUPABASE_URL = 'https://oxciczkwxwcvjliamxsh.supabase.co';
  const SUPABASE_PUB_KEY = 'sb_publishable_RTH8hQ2z-10d9NXBrPbR-w_NNJlQcPq';
  const SG_SEED_MAP = {
    'd24e4582-e89b-4a3d-a08f-34bec84cf98f': {
      title: 'Cabbage & Carrot Maggi Soup',
      summary: 'Instant Maggi simmered with sweet shredded cabbage and carrot for rainy HDB nights.',
      authorHandle: '@blk404_foodie',
    },
    'seed-resep-mie-nyemek-susu': {
      title: 'Creamy Lemak Coconut Chili Maggi',
      summary: 'Maggi + Coconut Cream + Chili Padi cooked thick and lemak in Potty Lah under 450W.',
      authorHandle: 'KAS Studio Team',
    },
    'seed-resep-nasi-gila-sosis': {
      title: 'Wok-Style Sausage & Luncheon Fried Rice',
      summary: 'Jasmine Rice + Mini Sausages + Canned Luncheon Meat seared right at the bottom of the pot.',
      authorHandle: 'KAS Studio Team',
    },
    'seed-drama-patungan-bos': {
      title: 'Night Drama: Office WhatsApp Farewell Gift Pool',
      summary: 'Day 28 with S$14 left in wallet and the office chat asks everyone to PayNow S$30 for Boss.',
      authorHandle: 'KAS Studio Team',
    },
  };

  function getWebClientHash() {
    const key = 'brokelah_web_client_uuid_v1';
    try {
      const existing = localStorage.getItem(key);
      if (existing && existing.length >= 16) return existing;
      const created = 'blhweb-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
      localStorage.setItem(key, created);
      return created;
    } catch {
      return 'blhweb-anon-' + Date.now().toString(36);
    }
  }

  function escapeWebHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function callSgRpc(fnName, payload) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_PUB_KEY,
          Authorization: `Bearer ${SUPABASE_PUB_KEY}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  const SPOTME_GIFTS = [
    {
      id: 'telur_dana',
      title: '🥚 2 Free Cracked Eggs + S$15',
      sub: 'Emergency protein & cash relief outside Blk 404 Common Room B',
      badge: 'SEND FREE',
    },
    {
      id: 'mie_sarden',
      title: '🍜 Maggi + Canned Sardines + S$10',
      sub: 'Instant 450W supper combo for rainy nights',
      badge: 'SEND FREE',
    },
    {
      id: 'token_dana',
      title: '⚡ +35% SP Sub-Meter Token + S$10',
      sub: 'Keeps the bedroom lights & Multi-Pot alive till Payday 1st',
      badge: 'SEND FREE',
    },
  ];

  function openSpotMeBailoutModal(opts = {}) {
    const rawCode = String(opts.code || '').trim().toUpperCase();
    if (!rawCode || rawCode.length < 5) return;
    const senderName = String(opts.sender || '@blk404_tenant').slice(0, 32);
    const senderDay = Math.min(30, Math.max(20, Number(opts.day) || 27));
    const senderMoney = Math.max(0, Number(opts.money) || 1500);
    const moneyTxt = `S$${(senderMoney / 1000).toFixed(2)}`;

    openModal({
      kicker: `BLK 404 GROCERY SOS • #${escapeWebHtml(rawCode)}`,
      title: `Spot ${escapeWebHtml(senderName)} on Day ${senderDay} lah!`,
      desc: `Your friend's in-game wallet is down to ${moneyTxt} before Payday 1st. Tap 1 free grocery care drop for Common Room B (100% fictional game gift, S$0 real money):`,
      html: `
        <div class="field-group" style="margin-bottom:10px">
          <label for="spotme-helper-handle">Your nickname (shown on your friend's screen):</label>
          <input id="spotme-helper-handle" class="text-input" type="text" maxlength="24" placeholder="e.g. @steady_kakak" value="@good_neighbor" />
        </div>
        <div id="spotme-gift-list" style="display:flex;flex-direction:column;gap:8px">
          ${SPOTME_GIFTS.map(
            (g) => `
            <button type="button" class="btn-secondary" data-spotme-gift="${g.id}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;padding:12px 14px;width:100%">
              <span><strong style="display:block">${escapeWebHtml(g.title)}</strong><small style="opacity:0.8">${escapeWebHtml(g.sub)}</small></span>
              <span class="spotme-tag" style="font-weight:900;white-space:nowrap">${escapeWebHtml(g.badge)}</span>
            </button>`
          ).join('')}
        </div>
        <div id="spotme-status" class="modal-status hidden" style="margin-top:10px"></div>
      `,
    });

    document.querySelectorAll('#spotme-gift-list [data-spotme-gift]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        document.querySelectorAll('#spotme-gift-list [data-spotme-gift]').forEach((b) => {
          b.disabled = true;
        });
        const tag = btn.querySelector('.spotme-tag');
        if (tag) tag.textContent = 'SENDING...';
        const giftId = btn.getAttribute('data-spotme-gift') || 'telur_dana';
        const helperHandle =
          document.getElementById('spotme-helper-handle')?.value?.trim() || '@good_neighbor';
        playSynthBlip(680, 0.08);
        const rpcRes = await callSgRpc('tt_send_bailout_gift', {
          p_code: rawCode,
          p_gift: giftId,
          p_helper_handle: helperHandle,
          p_helper_hash: getWebClientHash(),
          p_sender_handle: senderName,
          p_sender_character: 'raka',
          p_sender_day: senderDay,
          p_sender_money: senderMoney,
        });
        const statusEl = document.getElementById('spotme-status');
        if (statusEl) {
          statusEl.className = 'modal-status';
          statusEl.classList.remove('hidden');
          const already = Boolean(rpcRes && rpcRes.alreadyHelped);
          statusEl.innerHTML = already
            ? `<strong>Steady! Room B Already Spotted!</strong> Another friend just sent groceries for #${escapeWebHtml(rawCode)}, and you can still jump into Broke Lah! below:`
            : `<strong>Shiok lah! Care Drop Sent to ${escapeWebHtml(senderName)}!</strong> Next time they connect in Broke Lah!, your gift drops right outside Blk 404 Common Room B.<br/><div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><a class="btn-primary" href="/play/game/?edition=sg">Play Free Web Demo →</a><a class="btn-secondary" href="https://play.google.com/store/apps/details?id=id.kasstudio.brokelah" target="_blank" rel="noopener">Google Play</a></div>`;
        }
      });
    });
  }

  async function hydrateLiveSgCommunityVote(spotlightId) {
    const rows = await callSgRpc('tt_list_public_ideas', { p_client_hash: getWebClientHash() });
    if (!Array.isArray(rows) || !ideasGrid) return;
    const normalized = rows
      .filter((r) => r && r.id && r.title && r.status !== 'archived')
      .map((r) => {
        const ov = SG_SEED_MAP[r.id];
        return {
          id: String(r.id),
          track: String(r.track || 'resep'),
          title: ov ? ov.title : String(r.title),
          summary: ov ? ov.summary : String(r.summary || ''),
          authorHandle: ov
            ? ov.authorHandle
            : r.authorHandle === 'Tim KAS Studio'
              ? 'KAS Studio Team'
              : String(r.authorHandle || '@blk404_tenant'),
          status: String(r.status || 'voting'),
          votes: Math.max(0, Number(r.votes || 0)),
          votedByMe: Boolean(r.votedByMe),
        };
      });
    if (!normalized.length) return;

    if (spotlightId) {
      const target = normalized.find((x) => x.id === spotlightId);
      if (target) {
        openModal({
          kicker: 'BLK 404 WEEKLY COMMUNITY UPDATE • SUNDAY 23:59 SGT',
          title: target.title,
          desc: `Pitched by ${target.authorHandle}: "${target.summary}"`,
          html: `
            <div style="display:flex;flex-direction:column;gap:10px">
              <button type="button" id="btn-spotlight-upvote" class="btn-primary btn-full">
                ${target.votedByMe ? '▲ VOTED ✓' : '▲ UPVOTE THIS IDEA'} (${target.votes} Votes)
              </button>
              <a class="btn-secondary btn-full" style="text-align:center" href="/play/game/?edition=sg&amp;idea=${encodeURIComponent(target.id)}">
                Open Live Board Inside Broke Lah! Web Demo →
              </a>
              <div id="spotlight-vote-status" class="modal-status hidden"></div>
            </div>
          `,
        });
        const upBtn = document.getElementById('btn-spotlight-upvote');
        upBtn?.addEventListener('click', async () => {
          upBtn.disabled = true;
          const res = await callSgRpc('tt_toggle_idea_vote', {
            p_idea_id: target.id,
            p_client_hash: getWebClientHash(),
            p_weight: 1,
          });
          upBtn.disabled = false;
          if (res && res.ok) {
            playSynthBlip(720, 0.07);
            upBtn.textContent = `${res.voted ? '▲ VOTED ✓' : '▲ UPVOTE THIS IDEA'} (${res.votes} Votes)`;
            const st = document.getElementById('spotlight-vote-status');
            if (st) {
              st.className = 'modal-status';
              st.classList.remove('hidden');
              st.textContent = res.voted
                ? 'Vote counted for Sunday 23:59 SGT cutoff! Steady lah!'
                : 'Vote removed.';
            }
          }
        });
      }
    }
  }

  (function handleIncomingSgDeepParams() {
    try {
      const qs = new URLSearchParams(window.location.search || '');
      const bailoutCode = (qs.get('k') || qs.get('spotme') || qs.get('talangin') || '').trim();
      if (bailoutCode && bailoutCode.length >= 5) {
        openSpotMeBailoutModal({
          code: bailoutCode,
          sender: qs.get('dari') || qs.get('from') || '@blk404_tenant',
          day: qs.get('tgl') || qs.get('day') || 27,
          money: qs.get('sisa') || qs.get('money') || 1500,
        });
      }
      const spotlightIdea = (qs.get('idea') || qs.get('ide') || '').trim();
      if (spotlightIdea || window.location.hash === '#community' || window.location.hash === '#komunitas') {
        void hydrateLiveSgCommunityVote(spotlightIdea || null);
      }
    } catch {
      // ignore malformed URL parameters
    }
  })();
})();
