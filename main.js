(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const patternValueEl = document.getElementById("patternValue");
  const nextBlueprintBtn = document.getElementById("nextBlueprintBtn");
  const scaleBtn = document.getElementById("scaleBtn");
  const scaleValueEl = document.getElementById("scaleValue");
  const clearBtn = document.getElementById("clearBtn");
  const symmetryBtn = document.getElementById("symmetryBtn");
  const symmetryValueEl = document.getElementById("symmetryValue");
  const mirrorBtn = document.getElementById("mirrorBtn");
  const mirrorValueEl = document.getElementById("mirrorValue");
  const misalignBtn = document.getElementById("misalignBtn");
  const misalignValueEl = document.getElementById("misalignValue");
  const pointsValueEl = document.getElementById("pointsValue");
  const scoreValueEl = document.getElementById("scoreValue");
  const progressValueEl = document.getElementById("progressValue");
  const sentryStatusValueEl = document.getElementById("sentryStatusValue");
  const noiseValueEl = document.getElementById("noiseValue");
  const hitsValueEl = document.getElementById("hitsValue");
  const completeOverlay = document.getElementById("completeOverlay");
  const completePatternEl = document.getElementById("completePattern");
  const completeHitsEl = document.getElementById("completeHits");
  const completePeakNoiseEl = document.getElementById("completePeakNoise");
  const replayBtn = document.getElementById("replayBtn");
  const continueBtn = document.getElementById("continueBtn");
  const levelBadgeEl = document.getElementById("levelBadge");
  const timerPillEl = document.getElementById("timerPill");
  const timerValueEl = document.getElementById("timerValue");
  const levelBtn = document.getElementById("levelBtn");
  const restartBtn = document.getElementById("restartBtn");
  const diffBtn = document.getElementById("diffBtn");
  const diffValueEl = document.getElementById("diffValue");
  const completeTitleEl = document.getElementById("completeTitle");
  const completeSummaryEl = document.getElementById("completeSummary");

  // Offscreen cache for the stained-glass rose window
  const bgCanvas = document.createElement("canvas");
  const bgCtx = bgCanvas.getContext("2d");

  // Persistent offscreen layer for scaled pantograph wall drawings
  const artCanvas = document.createElement("canvas");
  const artCtx = artCanvas.getContext("2d");

  const SCALE_OPTIONS = [1.5, 2.0, 2.5, 3.0];
  const SYMMETRY_OPTIONS = [4, 6, 8, 12, 16];
  const DIFFICULTIES = [
    { name: "Easy", sentryMult: 0.85, driftMult: 0.6, hitMult: 1.15, noiseMult: 0.75 },
    { name: "Normal", sentryMult: 1.0, driftMult: 1.0, hitMult: 1.0, noiseMult: 1.0 },
    { name: "Hard", sentryMult: 1.45, driftMult: 1.9, hitMult: 0.82, noiseMult: 1.35 },
  ];

  // Miniature blueprint patterns defined in normalized local wedge coordinates
  // r: fraction of rose window radius (0..1), t: angular offset across one wedge (-0.45..0.45)
  const BLUEPRINTS = [
    {
      name: "Lotus Arc",
      color: "#7ceeff",
      points: [
        { r: 0.28, t: -0.22 },
        { r: 0.48, t: -0.1 },
        { r: 0.66, t: 0.0 },
        { r: 0.56, t: 0.16 },
        { r: 0.38, t: 0.22 },
      ],
    },
    {
      name: "Star Crest",
      color: "#ffd166",
      points: [
        { r: 0.32, t: -0.28 },
        { r: 0.68, t: -0.12 },
        { r: 0.42, t: 0.0 },
        { r: 0.72, t: 0.12 },
        { r: 0.34, t: 0.28 },
      ],
    },
    {
      name: "Crown Loop",
      color: "#f59bb2",
      points: [
        { r: 0.3, t: -0.24 },
        { r: 0.54, t: -0.2 },
        { r: 0.72, t: 0.0 },
        { r: 0.54, t: 0.2 },
        { r: 0.3, t: 0.24 },
        { r: 0.44, t: 0.0 },
      ],
    },
    {
      name: "Prism Wave",
      color: "#b39dff",
      points: [
        { r: 0.26, t: -0.28 },
        { r: 0.46, t: -0.14 },
        { r: 0.42, t: 0.0 },
        { r: 0.66, t: 0.14 },
        { r: 0.58, t: 0.28 },
      ],
    },
  ];

  const config = {
    symmetry: 6,
    outerRadiusRatio: 0.44,
    leadColor: "#090a10",
  };

  const jewelPalette = [
    ["#ff5c8a", "#8f133b"], // ruby rose
    ["#4ea8ff", "#0e388a"], // sapphire
    ["#b37dff", "#45198a"], // amethyst
    ["#35d8b2", "#0b5e50"], // emerald
    ["#ffc857", "#9a4f0a"], // amber gold
    ["#5be3ff", "#0c567a"], // cyan
  ];

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    cx: 0,
    cy: 0,
    radius: 0,
    time: 0,
    lastFrame: 0,
    pointer: {
      x: 0,
      y: 0,
      active: false,
    },
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
    },
    shard: {
      // Position relative to center (cx, cy)
      x: 110,
      y: -40,
      vx: 0,
      vy: 0,
      targetX: 110,
      targetY: -40,
      angle: 0,
      speed: 320,
      damping: 11,
    },
    blueprintIndex: 0,
    scaleIndex: 1, // 2.0x default
    symmetryIndex: 1, // 6x default for calm Level 1 tutorial
    mirrorEnabled: true,
    misalignedEnabled: false,
    axisOffsets: [],
    isDrawing: false,
    spaceDrawing: false,
    lastScaledX: null,
    lastScaledY: null,
    connectedCount: 0,
    customVertices: [],
    wallFlash: 0,
    tutorialComplete: false,
    noise: 0, // 0..100
    ripples: [],
    rippleCooldown: 0,
    sentries: [
      { angle: -Math.PI / 2, alert: 0 },
      { angle: Math.PI / 6, alert: 0 },
      { angle: (5 * Math.PI) / 6, alert: 0 },
    ],
    patrollers: [
      { t: -0.65, dir: 1, speed: 0.18, phase: 0, colliding: false },
    ],
    hits: 0,
    hitCooldown: 0,
    hitFlash: 0,
    hoveredNodeIdx: -1,
    peakNoise: 0,
    levelComplete: false,
    levelFailed: false,
    level: 1,
    timeLeft: 0,
    targetsRemaining: 1,
    secondaryBpIndex: -1,
    difficultyIndex: 1, // Normal
    score: 0,
    sparkles: [],
  };

  function spawnSparkles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 45 + Math.random() * 110;
      state.sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        r: 2 + Math.random() * 2.5,
      });
    }
  }

  function updateHudReadout() {
    if (scoreValueEl) scoreValueEl.textContent = String(state.score);
    if (progressValueEl) {
      const total = getActiveBlueprint().points.length;
      const pct = Math.min(100, Math.round((state.connectedCount / Math.max(1, total)) * 100));
      progressValueEl.textContent = `${pct}%`;
    }
    if (timerValueEl && state.level === 1) {
      timerValueEl.textContent = "\u221e";
      timerValueEl.style.color = "#e5c37a";
    }
    if (sentryStatusValueEl) {
      const maxAlert = Math.max(
        state.noise / 100,
        ...state.sentries.map((s) => s.alert)
      );
      if (maxAlert >= 0.72 || state.patrollers.some((p) => p.colliding)) {
        sentryStatusValueEl.textContent = "Triggered";
        sentryStatusValueEl.style.color = "#ff6b81";
      } else if (maxAlert >= 0.38) {
        sentryStatusValueEl.textContent = "Alert";
        sentryStatusValueEl.style.color = "#ffd166";
      } else {
        sentryStatusValueEl.textContent = "Calm";
        sentryStatusValueEl.style.color = "#6effbe";
      }
    }
  }

  function getDifficulty() {
    return DIFFICULTIES[state.difficultyIndex];
  }

  function cycleDifficulty() {
    state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
    const diff = getDifficulty();
    if (diffValueEl) {
      diffValueEl.textContent = diff.name;
      diffValueEl.style.color =
        diff.name === "Hard" ? "#ff6b81" : diff.name === "Easy" ? "#6effbe" : "#e5c37a";
    }
    if (diff.name === "Hard") {
      state.misalignedEnabled = true;
      if (misalignValueEl) misalignValueEl.textContent = "Misaligned";
      setBlueprint(3); // Complex Prism Wave pattern
    }
    generateAxisOffsets();
  }

  function loadLevel(num) {
    state.level = num;
    hideLevelComplete();
    state.levelFailed = false;
    state.hits = 0;
    state.peakNoise = 0;
    state.noise = 0;
    state.tutorialComplete = false;
    state.connectedCount = 0;
    state.customVertices = [];
    clearWallDrawing();

    if (hitsValueEl) {
      hitsValueEl.textContent = "0";
      hitsValueEl.style.color = "#e5c37a";
    }

    if (num === 2) {
      state.score = 0;
      config.symmetry = 8;
      state.symmetryIndex = 2; // 8x
      state.misalignedEnabled = true;
      state.blueprintIndex = 1; // Star Crest
      state.secondaryBpIndex = 2; // Crown Loop
      state.targetsRemaining = 2;
      state.timeLeft = 45;
      state.patrollers = [
        { t: -0.7, dir: 1, speed: 0.36, phase: 0, laneY: -28, colliding: false },
        { t: 0.65, dir: -1, speed: 0.32, phase: Math.PI, laneY: 28, colliding: false },
      ];
      if (levelBadgeEl) levelBadgeEl.textContent = "Level 2 \u00b7 Split Lanes";
      if (levelBtn) levelBtn.textContent = "Level 1";
      if (timerPillEl) timerPillEl.style.display = "flex";
      if (symmetryValueEl) symmetryValueEl.textContent = "8\u00d7";
      if (misalignValueEl) misalignValueEl.textContent = "Misaligned";
    } else {
      state.score = 0;
      config.symmetry = 6;
      state.symmetryIndex = 1; // 6x
      state.misalignedEnabled = false;
      state.blueprintIndex = 0; // Lotus Arc
      state.secondaryBpIndex = -1;
      state.targetsRemaining = 1;
      state.timeLeft = 0;
      state.patrollers = [
        { t: -0.65, dir: 1, speed: 0.18, phase: 0, laneY: 0, colliding: false },
      ];
      if (levelBadgeEl) levelBadgeEl.textContent = "Level 1 \u00b7 Tutorial";
      if (levelBtn) levelBtn.textContent = "Level 2";
      if (timerPillEl) timerPillEl.style.display = "none";
      if (symmetryValueEl) symmetryValueEl.textContent = "6\u00d7";
      if (misalignValueEl) misalignValueEl.textContent = "Aligned";
    }

    generateAxisOffsets();
    renderRoseWindowCache();
    updatePointsUI();
  }

  function showLevelComplete(failed = false) {
    if (state.levelComplete) return;
    state.levelComplete = true;
    state.levelFailed = failed;
    state.isDrawing = false;
    state.spaceDrawing = false;
    if (completeOverlay) {
      const card = completeOverlay.querySelector(".overlay-card");
      if (card) {
        card.classList.toggle("gameover", failed);
        card.classList.toggle("victory", !failed);
      }
      const eyebrow = completeOverlay.querySelector(".overlay-eyebrow");
      if (eyebrow) {
        eyebrow.textContent = failed
          ? "Game Over \u00b7 Alarm Triggered"
          : "Victory \u00b7 Glass Restored";
      }
    }
    if (completeTitleEl) {
      completeTitleEl.textContent = failed
        ? state.timeLeft <= 0 && state.level === 2
          ? "Time's Up!"
          : "Detected!"
        : `Level ${state.level} Complete!`;
    }
    if (completeSummaryEl) {
      completeSummaryEl.textContent = failed
        ? state.timeLeft <= 0 && state.level === 2
          ? "The sentries locked the rose window before both blueprints were finished."
          : "Too many sentry alerts! Move more gently and watch the lantern cones."
        : state.level === 2
          ? "Both split-lane blueprints have been etched onto the Giant Wall!"
          : "You traced the required blueprint onto the Giant Wall.";
    }
    if (continueBtn) {
      continueBtn.textContent = state.level === 1 ? "Start Level 2" : "Back to Level 1";
    }
    if (completePatternEl) completePatternEl.textContent = getActiveBlueprint().name;
    if (completeHitsEl) completeHitsEl.textContent = String(state.hits);
    if (completePeakNoiseEl) completePeakNoiseEl.textContent = `${Math.round(state.peakNoise)}%`;
    if (completeOverlay) completeOverlay.classList.remove("hidden");
  }

  function hideLevelComplete() {
    state.levelComplete = false;
    if (completeOverlay) completeOverlay.classList.add("hidden");
  }

  function replayLevel() {
    loadLevel(state.level);
  }

  function updatePointsUI() {
    if (pointsValueEl) {
      const total = getActiveBlueprint().points.length;
      pointsValueEl.textContent = `${state.connectedCount}/${total}`;
    }
  }

  function generateAxisOffsets() {
    const n = config.symmetry;
    const step = (Math.PI * 2) / n;
    state.axisOffsets = Array.from({ length: n }, (_, i) => {
      if (i === 0) return 0; // Keep primary guide axis anchored
      // Alternating subtle misalignment up to ~16% of a wedge step
      const sign = i % 2 === 0 ? 1 : -1;
      const mag = (0.08 + 0.08 * Math.sin(i * 2.1 + 0.7)) * step;
      return sign * mag;
    });
  }

  function getAxisAngle(i) {
    const step = (Math.PI * 2) / config.symmetry;
    if (!state.misalignedEnabled) return i * step;
    const diff = getDifficulty();
    const baseOffset = (state.axisOffsets[i] || 0) * diff.driftMult;
    const drift =
      i === 0
        ? 0
        : Math.sin(state.time * (0.85 * diff.driftMult) + i * 1.3) *
          (step * 0.05 * diff.driftMult);
    return i * step + baseOffset + drift;
  }

  function toggleMisalignedAxes() {
    state.misalignedEnabled = !state.misalignedEnabled;
    if (misalignValueEl) {
      misalignValueEl.textContent = state.misalignedEnabled ? "Misaligned" : "Aligned";
    }
  }

  function setSymmetryIndex(index) {
    state.symmetryIndex = (index + SYMMETRY_OPTIONS.length) % SYMMETRY_OPTIONS.length;
    config.symmetry = SYMMETRY_OPTIONS[state.symmetryIndex];
    if (symmetryValueEl) {
      symmetryValueEl.textContent = `${config.symmetry}×`;
    }
    state.lastScaledX = null;
    state.lastScaledY = null;
    generateAxisOffsets();
    renderRoseWindowCache();
  }

  function toggleMirrorMode() {
    state.mirrorEnabled = !state.mirrorEnabled;
    if (mirrorValueEl) {
      mirrorValueEl.textContent = state.mirrorEnabled ? "On" : "Off";
    }
  }

  function getPantographScale() {
    return SCALE_OPTIONS[state.scaleIndex];
  }

  function setScaleIndex(index) {
    state.scaleIndex = (index + SCALE_OPTIONS.length) % SCALE_OPTIONS.length;
    if (scaleValueEl) {
      scaleValueEl.textContent = `${getPantographScale().toFixed(1)}×`;
    }
    state.lastScaledX = null;
    state.lastScaledY = null;
  }

  function clearWallDrawing() {
    artCtx.clearRect(0, 0, state.width, state.height);
    state.lastScaledX = null;
    state.lastScaledY = null;
    state.connectedCount = 0;
    state.customVertices = [];
    updatePointsUI();
  }

  function getActiveBlueprint() {
    return BLUEPRINTS[state.blueprintIndex];
  }

  function setBlueprint(index) {
    state.blueprintIndex = (index + BLUEPRINTS.length) % BLUEPRINTS.length;
    state.connectedCount = 0;
    updatePointsUI();
    if (patternValueEl) {
      patternValueEl.textContent = getActiveBlueprint().name;
    }
  }

  function getBlueprintPoints(bp, radius, wedgeIndex = 0) {
    const step = (Math.PI * 2) / config.symmetry;
    // Place the primary blueprint wedge slightly upper-right (-PI/4) for comfortable viewing
    const baseAngle = -Math.PI / 4 + wedgeIndex * step;
    return bp.points.map((pt) => {
      const a = baseAngle + pt.t * step;
      const dist = pt.r * radius;
      return {
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
      };
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = Math.max(1, Math.floor(rect.width));
    state.height = Math.max(1, Math.floor(rect.height));

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    bgCanvas.width = canvas.width;
    bgCanvas.height = canvas.height;
    bgCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    artCanvas.width = canvas.width;
    artCanvas.height = canvas.height;
    artCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    state.cx = state.width / 2;
    state.cy = state.height / 2;
    state.radius = Math.min(state.width, state.height) * config.outerRadiusRatio;

    renderRoseWindowCache();
  }

  function fillGlassRadial(target, r1, r2, lightColor, darkColor) {
    const grad = target.createRadialGradient(0, 0, r1 * 0.4, 0, 0, r2);
    grad.addColorStop(0, lightColor);
    grad.addColorStop(1, darkColor);
    return grad;
  }

  function renderRoseWindowCache() {
    const g = bgCtx;
    const { cx, cy, radius } = state;
    const n = config.symmetry;
    const step = (Math.PI * 2) / n;

    g.clearRect(0, 0, state.width, state.height);

    // Ambient halo behind the stained glass
    const halo = g.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.38);
    halo.addColorStop(0, "rgba(180, 140, 255, 0.22)");
    halo.addColorStop(0.55, "rgba(70, 95, 190, 0.14)");
    halo.addColorStop(1, "rgba(5, 6, 12, 0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, state.width, state.height);

    g.save();
    g.translate(cx, cy);

    // Outer stone bezel
    g.beginPath();
    g.arc(0, 0, radius * 1.07, 0, Math.PI * 2);
    const stoneGrad = g.createRadialGradient(0, 0, radius * 0.9, 0, 0, radius * 1.08);
    stoneGrad.addColorStop(0, "#1d1c2b");
    stoneGrad.addColorStop(0.6, "#141420");
    stoneGrad.addColorStop(1, "#090a12");
    g.fillStyle = stoneGrad;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "rgba(229, 195, 122, 0.24)";
    g.stroke();

    // Base dark glass backing
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.fillStyle = "#080912";
    g.fill();

    // Ring 1: Outer lancet petals
    for (let i = 0; i < n; i++) {
      const a0 = i * step;
      const a1 = a0 + step;
      const mid = (a0 + a1) / 2;
      const [light, dark] = jewelPalette[i % jewelPalette.length];

      g.save();
      g.rotate(mid);
      g.beginPath();
      g.moveTo(radius * 0.62, 0);
      g.quadraticCurveTo(radius * 0.84, -radius * 0.21, radius * 0.985, 0);
      g.quadraticCurveTo(radius * 0.84, radius * 0.21, radius * 0.62, 0);
      g.closePath();

      g.fillStyle = fillGlassRadial(g, radius * 0.55, radius, light, dark);
      g.globalAlpha = 0.55;
      g.fill();

      g.globalAlpha = 1;
      g.lineWidth = Math.max(2, radius * 0.012);
      g.strokeStyle = config.leadColor;
      g.stroke();
      g.restore();

      // Small circular outer medallion between petals
      const medAngle = a0;
      const medR = radius * 0.86;
      const mx = Math.cos(medAngle) * medR;
      const my = Math.sin(medAngle) * medR;
      const [mLight, mDark] = jewelPalette[(i + 2) % jewelPalette.length];

      g.beginPath();
      g.arc(mx, my, radius * 0.068, 0, Math.PI * 2);
      const medGrad = g.createRadialGradient(mx, my, 1, mx, my, radius * 0.07);
      medGrad.addColorStop(0, mLight);
      medGrad.addColorStop(1, mDark);
      g.fillStyle = medGrad;
      g.globalAlpha = 0.68;
      g.fill();

      g.globalAlpha = 1;
      g.lineWidth = Math.max(1.8, radius * 0.01);
      g.strokeStyle = config.leadColor;
      g.stroke();
    }

    // Ring 2: Middle trefoil-inspired wedge panes
    for (let i = 0; i < n; i++) {
      const a0 = i * step;
      const a1 = a0 + step;
      const [light, dark] = jewelPalette[(i + 3) % jewelPalette.length];

      g.beginPath();
      g.arc(0, 0, radius * 0.62, a0, a1);
      g.arc(0, 0, radius * 0.34, a1, a0, true);
      g.closePath();

      g.fillStyle = fillGlassRadial(g, radius * 0.3, radius * 0.64, light, dark);
      g.globalAlpha = 0.42;
      g.fill();

      g.globalAlpha = 1;
      g.lineWidth = Math.max(2, radius * 0.011);
      g.strokeStyle = config.leadColor;
      g.stroke();
    }

    // Ring 3: Inner pointed star petals
    for (let i = 0; i < n; i++) {
      const mid = i * step + step * 0.5;
      const [light, dark] = jewelPalette[(i + 1) % jewelPalette.length];

      g.save();
      g.rotate(mid);
      g.beginPath();
      g.moveTo(radius * 0.14, 0);
      g.quadraticCurveTo(radius * 0.25, -radius * 0.095, radius * 0.36, 0);
      g.quadraticCurveTo(radius * 0.25, radius * 0.095, radius * 0.14, 0);
      g.closePath();

      g.fillStyle = fillGlassRadial(g, radius * 0.1, radius * 0.38, light, dark);
      g.globalAlpha = 0.62;
      g.fill();

      g.globalAlpha = 1;
      g.lineWidth = Math.max(1.8, radius * 0.01);
      g.strokeStyle = config.leadColor;
      g.stroke();
      g.restore();
    }

    // Concentric lead came rings
    const ringRatios = [0.14, 0.34, 0.62, 1.0];
    ringRatios.forEach((ratio) => {
      g.beginPath();
      g.arc(0, 0, radius * ratio, 0, Math.PI * 2);
      g.lineWidth = Math.max(2.5, radius * (ratio === 1.0 ? 0.022 : 0.014));
      g.strokeStyle = config.leadColor;
      g.stroke();
    });

    // Subtle gold inner rim accents
    g.beginPath();
    g.arc(0, 0, radius * 0.995, 0, Math.PI * 2);
    g.lineWidth = 1;
    g.strokeStyle = "rgba(229, 195, 122, 0.32)";
    g.stroke();

    // Central glowing oculus
    const oculus = g.createRadialGradient(0, 0, 1, 0, 0, radius * 0.14);
    oculus.addColorStop(0, "rgba(255, 240, 190, 0.85)");
    oculus.addColorStop(0.55, "rgba(235, 150, 90, 0.52)");
    oculus.addColorStop(1, "rgba(95, 35, 85, 0.65)");
    g.beginPath();
    g.arc(0, 0, radius * 0.14, 0, Math.PI * 2);
    g.fillStyle = oculus;
    g.fill();
    g.lineWidth = Math.max(2, radius * 0.012);
    g.strokeStyle = config.leadColor;
    g.stroke();

    // Darken slightly so future gameplay drawings pop cleanly on top
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.fillStyle = "rgba(6, 7, 16, 0.28)";
    g.fill();

    g.restore();
  }

  function update(dt) {
    state.time += dt;

    const maxR = state.radius * 0.92;
    const { shard, keys, pointer } = state;

    // Keyboard input moves the target directly
    let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      kx /= len;
      ky /= len;
      shard.targetX += kx * shard.speed * dt;
      shard.targetY += ky * shard.speed * dt;
    } else if (pointer.active) {
      shard.targetX = pointer.x - state.cx;
      shard.targetY = pointer.y - state.cy;
    }

    // Clamp target within the rose window
    const targetDist = Math.hypot(shard.targetX, shard.targetY);
    if (targetDist > maxR) {
      const scale = maxR / targetDist;
      shard.targetX *= scale;
      shard.targetY *= scale;
    }

    // Smooth exponential damping toward target
    const prevX = shard.x;
    const prevY = shard.y;
    const alpha = 1 - Math.exp(-shard.damping * dt);
    shard.x += (shard.targetX - shard.x) * alpha;
    shard.y += (shard.targetY - shard.y) * alpha;

    if (state.wallFlash > 0) {
      state.wallFlash = Math.max(0, state.wallFlash - dt * 1.8);
    }
    if (state.hitCooldown > 0) {
      state.hitCooldown = Math.max(0, state.hitCooldown - dt);
    }
    if (state.hitFlash > 0) {
      state.hitFlash = Math.max(0, state.hitFlash - dt * 2.4);
    }

    shard.vx = (shard.x - prevX) / Math.max(dt, 0.0001);
    shard.vy = (shard.y - prevY) / Math.max(dt, 0.0001);

    const speed = Math.hypot(shard.vx, shard.vy);
    if (speed > 4) {
      shard.angle = Math.atan2(shard.vy, shard.vx);
    } else {
      state.score = 0;
      shard.angle = Math.atan2(shard.y, shard.x);
    }

    // Sound detection: excessive movement builds noise and alerts sentries
    const speedThreshold = 205;
    if (speed > speedThreshold) {
      const excess = (speed - speedThreshold) / 280;
      state.noise = Math.min(100, state.noise + excess * 115 * getDifficulty().noiseMult * dt);
      state.rippleCooldown -= dt;
      if (state.rippleCooldown <= 0) {
        state.ripples.push({
          x: shard.x,
          y: shard.y,
          r: 8,
          alpha: Math.min(0.8, 0.3 + excess * 0.5),
        });
        state.rippleCooldown = 0.16;
      }
    } else {
      state.score = 0;
      state.noise = Math.max(0, state.noise - 34 * dt);
    }

    if (state.noise > state.peakNoise) {
      state.peakNoise = state.noise;
    }

    if (noiseValueEl) {
      const pct = Math.round(state.noise);
      noiseValueEl.textContent = `${pct}%`;
      noiseValueEl.style.color =
        pct >= 75 ? "#ff6b81" : pct >= 40 ? "#ffd166" : "#e5c37a";
    }

    // Update sound ripples
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += 160 * dt;
      rp.alpha -= 0.9 * dt;
      if (rp.alpha <= 0) {
        state.ripples.splice(i, 1);
      }
    }

    // Update jewel sparkle particles
    for (let i = state.sparkles.length - 1; i >= 0; i--) {
      const sp = state.sparkles[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      sp.life -= dt;
      if (sp.life <= 0) {
        state.sparkles.splice(i, 1);
      }
    }

    // Update sentry alertness based on noise level
    const targetAlert = state.noise / 100;
    const alertLerp = 1 - Math.exp(-6 * dt);
    state.sentries.forEach((s) => {
      s.alert += (targetAlert - s.alert) * alertLerp;
    });
    updateHudReadout();

    // Level 2 countdown timer
    if (state.level === 2 && !state.levelComplete) {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      if (timerValueEl) {
        const secs = Math.ceil(state.timeLeft);
        timerValueEl.textContent = `${secs}s`;
        timerValueEl.style.color = secs <= 10 ? "#ff6b81" : "#e5c37a";
      }
      if (state.timeLeft <= 0) {
        showLevelComplete(true);
      }
    }

    // Update patrolling sentries along the central walkway
    const speedBoost = (1 + targetAlert * 0.75) * getDifficulty().sentryMult;
    state.patrollers.forEach((p) => {
      p.t += p.dir * p.speed * speedBoost * dt;
      p.phase += dt * 7.5 * speedBoost;
      if (p.t >= 0.82) {
        p.t = 0.82;
        p.dir = -1;
      } else if (p.t <= -0.82) {
        p.t = -0.82;
        p.dir = 1;
      }
    });

    checkCollisions();

    // Scale-driven pantograph copies miniature shard movement onto the larger wall layer
    const activeDraw = state.isDrawing || state.spaceDrawing;
    const scale = getPantographScale();
    const scaledX = shard.x * scale;
    const scaledY = shard.y * scale;
    const wallR = Math.hypot(scaledX, scaledY);
    const maxWallR = state.radius * 0.985;
    const wallX = wallR > maxWallR ? (scaledX / wallR) * maxWallR : scaledX;
    const wallY = wallR > maxWallR ? (scaledY / wallR) * maxWallR : scaledY;

    if (activeDraw) {
      if (state.lastScaledX !== null && state.lastScaledY !== null) {
        const moveDist = Math.hypot(wallX - state.lastScaledX, wallY - state.lastScaledY);
        if (moveDist > 0.6) {
          drawScaledWallStroke(state.lastScaledX, state.lastScaledY, wallX, wallY);
        }
      }
      state.lastScaledX = wallX;
      state.lastScaledY = wallY;
      checkBlueprintConnection(shard.x, shard.y);
    } else {
      state.score = 0;
      state.lastScaledX = null;
      state.lastScaledY = null;
    }
  }

  function registerDetectionHit() {
    if (state.hitCooldown > 0 || state.levelComplete) return;
    state.hits += 1;
    state.hitCooldown = 1.1;
    state.hitFlash = 1.0;
    state.noise = Math.min(100, state.noise + 18);
    if (hitsValueEl) {
      hitsValueEl.textContent = String(state.hits);
      hitsValueEl.style.color = "#ff6b81";
    }
    if (state.level === 2 && state.hits >= 3) {
      showLevelComplete(true);
    }
  }

  function checkCollisions() {
    if (state.levelComplete) return;
    const sx = state.shard.x;
    const sy = state.shard.y;

    // 1. Player <-> Blueprint drawing node proximity
    const bp = getActiveBlueprint();
    const pts = getBlueprintPoints(bp, state.radius, 0);
    const nodeHitR = Math.max(18, state.radius * 0.085);
    state.hoveredNodeIdx = -1;
    for (let i = 0; i < pts.length; i++) {
      if (Math.hypot(sx - pts[i].x, sy - pts[i].y) <= nodeHitR) {
        state.hoveredNodeIdx = i;
        break;
      }
    }

    // 2. Player <-> Patrolling sentry body & lantern cone
    const halfSpan = state.radius * 0.92;
    const coneLen = 46;
    const shardR = 11;
    state.patrollers.forEach((p) => {
      const px = p.t * halfSpan;
      const py = p.laneY || 0;
      const distBody = Math.hypot(sx - px, sy - py);
      const inBody = distBody <= 7.5 + shardR;

      // Forward-facing lantern cone approximation
      const dx = (sx - px) * p.dir;
      const dy = Math.abs(sy - py);
      const inCone = dx >= 0 && dx <= coneLen && dy <= 14 * (dx / coneLen) + 6;

      p.colliding = inBody || inCone;
      if (p.colliding) {
        registerDetectionHit();
      }
    });
  }

  function checkBlueprintConnection(sx, sy) {
    const bp = getActiveBlueprint();
    if (state.connectedCount >= bp.points.length) return;
    const pts = getBlueprintPoints(bp, state.radius, 0);
    const nextPt = pts[state.connectedCount];
    if (!nextPt) return;

    const hitRadius = Math.max(18, state.radius * 0.085);
    if (Math.hypot(sx - nextPt.x, sy - nextPt.y) <= hitRadius) {
      if (state.connectedCount > 0) {
        const prevPt = pts[state.connectedCount - 1];
        const scale = getPantographScale();
        drawScaledWallStroke(
          prevPt.x * scale,
          prevPt.y * scale,
          nextPt.x * scale,
          nextPt.y * scale
        );
      }
      state.connectedCount += 1;
      state.score += 100;
      spawnSparkles(nextPt.x, nextPt.y, bp.color, 14);
      updatePointsUI();
      if (state.connectedCount === bp.points.length) {
        state.score += 500;
        spawnSparkles(0, 0, "#fff6d6", 28);
        state.tutorialComplete = true;
        stampBlueprintToGiantWall(bp);
        if (state.level === 2 && state.targetsRemaining > 1) {
          // Advance to the second dual blueprint target in Level 2
          state.targetsRemaining -= 1;
          state.blueprintIndex = state.secondaryBpIndex;
          state.secondaryBpIndex = -1;
          state.connectedCount = 0;
          updatePointsUI();
        } else {
      state.score = 0;
          showLevelComplete(false);
        }
      }
    }
  }

  function stampBlueprintToGiantWall(bp) {
    const pts = getBlueprintPoints(bp, state.radius, 0);
    const scale = Math.max(getPantographScale(), 1.35);
    const maxWallR = state.radius * 0.985;

    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      let x0 = a.x * scale;
      let y0 = a.y * scale;
      let x1 = b.x * scale;
      let y1 = b.y * scale;

      const r0 = Math.hypot(x0, y0);
      const r1 = Math.hypot(x1, y1);
      if (r0 > maxWallR) {
        x0 = (x0 / r0) * maxWallR;
        y0 = (y0 / r0) * maxWallR;
      }
      if (r1 > maxWallR) {
        x1 = (x1 / r1) * maxWallR;
        y1 = (y1 / r1) * maxWallR;
      }

      drawScaledWallStroke(x0, y0, x1, y1);
    }
    state.wallFlash = 1.0;
  }

  function connectCustomVertex() {
    const scale = getPantographScale();
    let vx = state.shard.x * scale;
    let vy = state.shard.y * scale;
    const r = Math.hypot(vx, vy);
    const maxWallR = state.radius * 0.985;
    if (r > maxWallR) {
      vx = (vx / r) * maxWallR;
      vy = (vy / r) * maxWallR;
    }

    if (state.customVertices.length > 0) {
      const prev = state.customVertices[state.customVertices.length - 1];
      drawScaledWallStroke(prev.x, prev.y, vx, vy);
    }
    state.customVertices.push({ x: vx, y: vy });
    checkBlueprintConnection(state.shard.x, state.shard.y);
  }

  function drawScaledWallStroke(x0, y0, x1, y1) {
    const bp = getActiveBlueprint();
    const step = (Math.PI * 2) / config.symmetry;

    artCtx.save();
    artCtx.translate(state.cx, state.cy);
    artCtx.lineCap = "round";
    artCtx.lineJoin = "round";

    const passes = state.mirrorEnabled ? [1, -1] : [1];

    for (let i = 0; i < config.symmetry; i++) {
      const axisAngle = getAxisAngle(i);
      for (const flip of passes) {
        artCtx.save();
        artCtx.rotate(axisAngle);
        if (flip === -1) {
          artCtx.scale(1, -1);
        }

        // Outer stained-glass glow stroke
        artCtx.beginPath();
        artCtx.moveTo(x0, y0);
        artCtx.lineTo(x1, y1);
        artCtx.strokeStyle = `${bp.color}55`;
        artCtx.lineWidth = 7;
        artCtx.stroke();

        // Crisp inner filament stroke
        artCtx.beginPath();
        artCtx.moveTo(x0, y0);
        artCtx.lineTo(x1, y1);
        artCtx.strokeStyle = "#fff6de";
        artCtx.lineWidth = 2;
        artCtx.stroke();

        artCtx.restore();
      }
    }

    artCtx.restore();
  }

  function drawAmbientShimmer() {
    ctx.save();
    ctx.translate(state.cx, state.cy);
    ctx.rotate(state.time * 0.03);
    const pulse = 0.05 + 0.025 * Math.sin(state.time * 1.1);
    const grad = ctx.createRadialGradient(0, 0, state.radius * 0.05, 0, 0, state.radius);
    grad.addColorStop(0, `rgba(255, 232, 175, ${pulse * 1.6})`);
    grad.addColorStop(0.6, `rgba(140, 175, 255, ${pulse * 0.6})`);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, state.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function solveTwoBoneIK(x, y, L1, L2) {
    const dist = Math.max(0.001, Math.min(Math.hypot(x, y), L1 + L2 - 0.5));
    const clampedDist = Math.max(Math.abs(L1 - L2) + 0.5, dist);
    const baseAngle = Math.atan2(y, x);
    const cosElbow = (L1 * L1 + clampedDist * clampedDist - L2 * L2) / (2 * L1 * clampedDist);
    const clampedCos = Math.max(-1, Math.min(1, cosElbow));
    const shoulderOffset = Math.acos(clampedCos);
    const elbowAngle = baseAngle - shoulderOffset;

    return {
      ex: Math.cos(elbowAngle) * L1,
      ey: Math.sin(elbowAngle) * L1,
    };
  }

  function drawShardShape(size, fill, stroke, glow) {
    ctx.save();
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    ctx.moveTo(size * 1.45, 0);
    ctx.lineTo(0, -size * 0.72);
    ctx.lineTo(-size * 0.9, 0);
    ctx.lineTo(0, size * 0.72);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Inner facet highlight
    ctx.beginPath();
    ctx.moveTo(size * 0.9, 0);
    ctx.lineTo(0, -size * 0.34);
    ctx.lineTo(-size * 0.4, 0);
    ctx.lineTo(0, size * 0.34);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fill();
    ctx.restore();
  }

  function drawPantograph() {
    const step = (Math.PI * 2) / config.symmetry;
    const { shard } = state;
    const r = Math.hypot(shard.x, shard.y);
    const baseAngle = Math.atan2(shard.y, shard.x);

    const armLen = state.radius * 0.52;
    const mainIK = solveTwoBoneIK(shard.x, shard.y, armLen, armLen);

    ctx.save();
    ctx.translate(state.cx, state.cy);

    // Subtle symmetric echoed shards around the rose window
    for (let i = 1; i < config.symmetry; i++) {
      const a = i * step;
      const sx = Math.cos(baseAngle + a) * r;
      const sy = Math.sin(baseAngle + a) * r;
      const hue = (i * (360 / config.symmetry) + state.time * 24) % 360;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sx, sy);
      ctx.strokeStyle = `hsla(${hue}, 82%, 72%, 0.16)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(shard.angle + a);
      drawShardShape(
        7.5,
        `hsla(${hue}, 88%, 72%, 0.72)`,
        `hsla(${hue}, 95%, 90%, 0.85)`,
        null
      );
      ctx.restore();
    }

    // Main articulated brass pantograph arm
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Shadow pass
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(mainIK.ex, mainIK.ey);
    ctx.lineTo(shard.x, shard.y);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
    ctx.lineWidth = 7;
    ctx.stroke();

    // Brass arm pass
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(mainIK.ex, mainIK.ey);
    ctx.lineTo(shard.x, shard.y);
    ctx.strokeStyle = "#e5c37a";
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Inner filigree line
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(mainIK.ex, mainIK.ey);
    ctx.lineTo(shard.x, shard.y);
    ctx.strokeStyle = "rgba(255, 245, 214, 0.7)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Center pivot joint
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#1f1d2c";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#f2d68d";
    ctx.stroke();

    // Elbow hinge joint
    ctx.beginPath();
    ctx.arc(mainIK.ex, mainIK.ey, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#2b2538";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#e5c37a";
    ctx.stroke();

    // Primary controllable symmetry-shard stylus head
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(shard.angle);
    drawShardShape(12, "#7ceeff", "#fff6d6", "rgba(124, 238, 255, 0.85)");
    ctx.restore();

    // Scale-driven outer wall stylus preview linked to the miniature shard
    const scale = getPantographScale();
    let wallX = shard.x * scale;
    let wallY = shard.y * scale;
    const wallR = Math.hypot(wallX, wallY);
    const maxWallR = state.radius * 0.985;
    if (wallR > maxWallR) {
      wallX = (wallX / wallR) * maxWallR;
      wallY = (wallY / wallR) * maxWallR;
    }

    // Dashed amplification link showing miniature -> wall projection
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(shard.x, shard.y);
    ctx.lineTo(wallX, wallY);
    ctx.strokeStyle = "rgba(255, 214, 128, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Scaled outer wall pen tip
    const activeDraw = state.isDrawing || state.spaceDrawing;
    ctx.beginPath();
    ctx.arc(wallX, wallY, activeDraw ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = activeDraw ? "#fff6d6" : "rgba(255, 214, 128, 0.35)";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = activeDraw ? getActiveBlueprint().color : "#f2d68d";
    ctx.stroke();

    ctx.restore();
  }

  function drawBlueprints() {
    const bp = getActiveBlueprint();

    ctx.save();
    ctx.translate(state.cx, state.cy);

    // Subtle echoed blueprint traces around the other symmetry wedges
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = `${bp.color}44`;
    for (let i = 1; i < config.symmetry; i++) {
      const pts = getBlueprintPoints(bp, state.radius, i);
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }
    ctx.restore();

    // Primary guide blueprint on wedge 0
    const pts = getBlueprintPoints(bp, state.radius, 0);
    const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.2);

    // Soft glowing underlay
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = `${bp.color}33`;
    ctx.lineWidth = 12;
    ctx.stroke();

    // Dashed tracing line
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -state.time * 18;
    ctx.strokeStyle = bp.color;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // Blueprint anchor nodes (checkpoints)
    pts.forEach((p, idx) => {
      const isDone = idx < state.connectedCount;
      const isNext = idx === state.connectedCount;
      const isHovered = idx === state.hoveredNodeIdx;
      const nodeR = isNext || isHovered ? 6.5 : 4.5;

      ctx.beginPath();
      ctx.arc(p.x, p.y, nodeR + (isHovered ? 6 : 3), 0, Math.PI * 2);
      ctx.fillStyle = isDone
        ? "rgba(110, 255, 190, 0.35)"
        : isHovered
          ? "rgba(255, 246, 214, 0.32)"
          : `${bp.color}28`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = isDone ? "#6effbe" : isNext ? "#fff6d6" : "#121526";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = isDone ? "#6effbe" : bp.color;
      ctx.stroke();

      // Tiny step number on primary guide nodes
      ctx.fillStyle = isDone || isNext ? "#10121f" : "#eaf8ff";
      ctx.font = "600 7.5px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), p.x, p.y + 0.5);
    });

    ctx.restore();

    // Miniature blueprint preview card in top-left of canvas
    drawMiniatureBlueprintCard(bp);
  }

  function drawMiniatureBlueprintCard(bp) {
    const pad = 16;
    const cardW = 104;
    const cardH = 112;
    const x = pad;
    const y = pad;

    ctx.save();
    ctx.fillStyle = "rgba(12, 14, 24, 0.78)";
    ctx.strokeStyle = "rgba(229, 195, 122, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#b8b6c8";
    ctx.font = "600 9.5px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BLUEPRINT", x + cardW / 2, y + 16);

    // Mini normalized diagram
    const miniPts = bp.points.map((pt) => ({
      x: x + cardW / 2 + pt.t * 120,
      y: y + cardH - 22 - pt.r * 74,
    }));

    ctx.beginPath();
    miniPts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = bp.color;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    miniPts.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, idx === 0 ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = idx === 0 ? "#fff6d6" : bp.color;
      ctx.fill();
    });

    ctx.fillStyle = "#f3efe6";
    ctx.font = "600 10.5px system-ui, sans-serif";
    ctx.fillText(bp.name, x + cardW / 2, y + cardH - 9);
    ctx.restore();
  }

  function drawSymmetryAxes() {
    ctx.save();
    ctx.translate(state.cx, state.cy);

    for (let i = 0; i < config.symmetry; i++) {
      const a = getAxisAngle(i);
      ctx.save();
      if (state.misalignedEnabled && i !== 0) {
        ctx.setLineDash([5, 5]);
      }
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * state.radius, Math.sin(a) * state.radius);
      if (i === 0) {
        ctx.strokeStyle = "rgba(245, 214, 141, 0.38)";
        ctx.lineWidth = 1.5;
      } else if (state.misalignedEnabled) {
        ctx.strokeStyle = "rgba(255, 132, 138, 0.32)";
        ctx.lineWidth = 1.1;
      } else {
      state.score = 0;
        ctx.strokeStyle = "rgba(229, 195, 122, 0.14)";
        ctx.lineWidth = 0.9;
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawGiantWallFrame() {
    const pad = 12;
    const x = pad;
    const y = pad;
    const w = state.width - pad * 2;
    const h = state.height - pad * 2;

    ctx.save();
    // Subtle outer wall border
    ctx.strokeStyle =
      state.hitFlash > 0
        ? `rgba(255, 77, 109, ${0.45 + state.hitFlash * 0.5})`
        : state.wallFlash > 0
          ? `rgba(255, 224, 140, ${0.35 + state.wallFlash * 0.55})`
          : "rgba(229, 195, 122, 0.18)";
    ctx.lineWidth = state.wallFlash > 0 || state.hitFlash > 0 ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.stroke();

    // Soft celebratory glow when a blueprint is stamped onto the wall
    if (state.wallFlash > 0) {
      ctx.fillStyle = `rgba(255, 232, 165, ${state.wallFlash * 0.08})`;
      ctx.fill();
    } else if (state.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 77, 109, ${state.hitFlash * 0.12})`;
      ctx.fill();
    }

    // Small architectural label in top-right corner of the wall
    ctx.fillStyle = "rgba(229, 195, 122, 0.65)";
    ctx.font = "600 9.5px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("GIANT WALL \u00b7 LIVE PROJECTION", state.width - 24, 22);

    // Gentle Level 1 tutorial prompt banner inside the stage
    const msg = state.tutorialComplete
      ? "Blueprint Complete! Press B for the next pattern or C to clear"
      : "Level 1 Tutorial \u00b7 Hold click/Space & trace nodes 1 \u2192 " +
        getActiveBlueprint().points.length +
        " smoothly";
    ctx.fillStyle = state.tutorialComplete
      ? "rgba(110, 255, 190, 0.9)"
      : "rgba(243, 239, 230, 0.78)";
    ctx.font = "500 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(msg, state.width / 2, state.height - 20);
    ctx.restore();
  }

  function drawSoundSentries() {
    const sentryDist = state.radius * 1.07;

    ctx.save();
    ctx.translate(state.cx, state.cy);

    // Expanding sound ripples emitted by excessive movement
    state.ripples.forEach((rp) => {
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 132, 138, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });

    // Sound-sensitive sentries mounted along the outer rose-window bezel
    state.sentries.forEach((s) => {
      const sx = Math.cos(s.angle) * sentryDist;
      const sy = Math.sin(s.angle) * sentryDist;
      const isTriggered = s.alert >= 0.72;
      const isWarning = s.alert >= 0.38;

      const coreColor = isTriggered
        ? "#ff4d6d"
        : isWarning
          ? "#ffd166"
          : "#5be3ff";

      // Scanning beam toward the shard when alert
      if (s.alert > 0.35) {
        const beamAlpha = (s.alert - 0.35) * 0.42;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(state.shard.x, state.shard.y);
        ctx.strokeStyle = isTriggered
          ? `rgba(255, 77, 109, ${beamAlpha})`
          : `rgba(255, 209, 102, ${beamAlpha * 0.8})`;
        ctx.lineWidth = isTriggered ? 3.5 : 2;
        ctx.stroke();
        ctx.restore();
      }

      // Outer sentry housing
      const shake = isTriggered ? Math.sin(state.time * 42 + s.angle) * 2.5 : 0;
      ctx.save();
      ctx.translate(sx + shake, sy);

      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = "#161626";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = coreColor;
      ctx.stroke();

      // Glowing sentry eye
      ctx.beginPath();
      ctx.arc(0, 0, 4.5 + s.alert * 3, 0, Math.PI * 2);
      ctx.fillStyle = coreColor;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = 8 + s.alert * 12;
      ctx.fill();
      ctx.restore();
    });

    ctx.restore();
  }

  function drawPatrollingSentries() {
    const halfSpan = state.radius * 0.92;
    const walkwayH = 26;
    const noiseRatio = state.noise / 100;
    const isTriggered = noiseRatio >= 0.72;
    const isWarning = noiseRatio >= 0.38;
    const eyeColor = isTriggered
      ? "#ff4d6d"
      : isWarning
        ? "#ffd166"
        : "#7ceeff";

    ctx.save();
    ctx.translate(state.cx, state.cy);

    // Central stone walkway band (split into dual lanes on Level 2)
    if (state.level === 2) {
      [-28, 28].forEach((ly) => {
        ctx.fillStyle = "rgba(18, 19, 32, 0.44)";
        ctx.beginPath();
        ctx.roundRect(-halfSpan, ly - 11, halfSpan * 2, 22, 11);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255, 132, 138, 0.28)";
        ctx.stroke();
      });
    } else {
      state.score = 0;
      ctx.fillStyle = "rgba(18, 19, 32, 0.42)";
      ctx.beginPath();
      ctx.roundRect(-halfSpan, -walkwayH / 2, halfSpan * 2, walkwayH, 13);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(229, 195, 122, 0.24)";
      ctx.stroke();
    }

    // Subtle center paving dashes
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(-halfSpan + 18, 0);
    ctx.lineTo(halfSpan - 18, 0);
    ctx.strokeStyle = "rgba(229, 195, 122, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Patrolling sentries with simple bobbing & stride animation
    state.patrollers.forEach((p) => {
      const px = p.t * halfSpan;
      const py = p.laneY || 0;
      const bob = Math.abs(Math.sin(p.phase)) * -3;
      const stride = Math.sin(p.phase) * 4.5;

      ctx.save();
      ctx.translate(px, py + bob);

      // Sweeping lantern vision cone in facing direction
      const coneLen = 46;
      const coneGrad = ctx.createLinearGradient(0, 0, p.dir * coneLen, 0);
      coneGrad.addColorStop(
        0,
        isTriggered
          ? "rgba(255, 77, 109, 0.28)"
          : isWarning
            ? "rgba(255, 209, 102, 0.22)"
            : "rgba(124, 238, 255, 0.16)"
      );
      coneGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(p.dir * coneLen, -14);
      ctx.lineTo(p.dir * coneLen, 14);
      ctx.closePath();
      ctx.fillStyle = coneGrad;
      ctx.fill();

      // Animated legs
      ctx.strokeStyle = "#d9c28c";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-2, 5);
      ctx.lineTo(-2 + stride, 11);
      ctx.moveTo(2, 5);
      ctx.lineTo(2 - stride, 11);
      ctx.stroke();

      // Cloak/body silhouette
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = p.colliding ? "#4a1222" : "#191829";
      ctx.fill();
      ctx.lineWidth = p.colliding ? 2.6 : 1.6;
      ctx.strokeStyle = p.colliding ? "#ff4d6d" : eyeColor;
      ctx.stroke();

      // Highlight ring on active detection collision
      if (p.colliding) {
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 77, 109, 0.75)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Glowing visor eye
      ctx.beginPath();
      ctx.arc(p.dir * 3.5, -1, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = eyeColor;
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = 8;
      ctx.fill();

      ctx.restore();
    });

    ctx.restore();
  }

  function drawSparkles() {
    ctx.save();
    ctx.translate(state.cx, state.cy);
    state.sparkles.forEach((sp) => {
      const alpha = Math.max(0, sp.life / sp.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);
    ctx.drawImage(bgCanvas, 0, 0, state.width, state.height);
    drawAmbientShimmer();
    drawSymmetryAxes();
    ctx.drawImage(artCanvas, 0, 0, state.width, state.height);
    drawBlueprints();
    drawPatrollingSentries();
    drawPantograph();
    drawSoundSentries();
    drawSparkles();
    drawGiantWallFrame();
  }

  function loop(now) {
    if (!state.lastFrame) state.lastFrame = now;
    const dt = Math.min((now - state.lastFrame) / 1000, 0.05);
    state.lastFrame = now;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = e.clientX - rect.left;
    state.pointer.y = e.clientY - rect.top;
    state.pointer.active = true;
  });

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = e.clientX - rect.left;
    state.pointer.y = e.clientY - rect.top;
    state.pointer.active = true;
    state.isDrawing = true;
  });

  window.addEventListener("pointerup", () => {
    state.isDrawing = false;
  });

  canvas.addEventListener("pointerleave", () => {
    state.pointer.active = false;
  });

  function setKeyState(code, isDown) {
    if (code === "ArrowUp" || code === "KeyW") state.keys.up = isDown;
    if (code === "ArrowDown" || code === "KeyS") state.keys.down = isDown;
    if (code === "ArrowLeft" || code === "KeyA") state.keys.left = isDown;
    if (code === "ArrowRight" || code === "KeyD") state.keys.right = isDown;
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "Space") {
      state.spaceDrawing = true;
    } else if (e.code === "Enter") {
      connectCustomVertex();
    } else if (e.code === "KeyC") {
      clearWallDrawing();
    } else if (e.code === "KeyS" && !state.keys.down) {
      // Allow S for symmetry only when Shift+S or use separate check
    } else if (e.code === "KeyM") {
      toggleMirrorMode();
    } else if (e.code === "KeyX") {
      toggleMisalignedAxes();
    } else if (e.code === "KeyR") {
      setSymmetryIndex(state.symmetryIndex + 1);
    } else if (e.code === "KeyL") {
      loadLevel(state.level === 1 ? 2 : 1);
    } else if (e.code === "KeyF") {
      replayLevel();
    } else if (e.code === "KeyD") {
      // Allow D for movement; only cycle difficulty with Shift+D
      if (e.shiftKey) cycleDifficulty();
    } else if (e.code === "BracketLeft") {
      setScaleIndex(state.scaleIndex - 1);
    } else if (e.code === "BracketRight") {
      setScaleIndex(state.scaleIndex + 1);
    } else if (e.code === "KeyB") {
      setBlueprint(state.blueprintIndex + 1);
    } else if (e.code === "Digit1") {
      setBlueprint(0);
    } else if (e.code === "Digit2") {
      setBlueprint(1);
    } else if (e.code === "Digit3") {
      setBlueprint(2);
    } else if (e.code === "Digit4") {
      setBlueprint(3);
    }
    setKeyState(e.code, true);
  });

  if (nextBlueprintBtn) {
    nextBlueprintBtn.addEventListener("click", () => {
      setBlueprint(state.blueprintIndex + 1);
    });
  }

  if (scaleBtn) {
    scaleBtn.addEventListener("click", () => {
      setScaleIndex(state.scaleIndex + 1);
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", clearWallDrawing);
  }

  if (symmetryBtn) {
    symmetryBtn.addEventListener("click", () => {
      setSymmetryIndex(state.symmetryIndex + 1);
    });
  }

  if (mirrorBtn) {
    mirrorBtn.addEventListener("click", toggleMirrorMode);
  }

  if (misalignBtn) {
    misalignBtn.addEventListener("click", toggleMisalignedAxes);
  }

  if (replayBtn) {
    replayBtn.addEventListener("click", replayLevel);
  }

  if (continueBtn) {
    continueBtn.addEventListener("click", () => {
      loadLevel(state.level === 1 ? 2 : 1);
    });
  }

  if (levelBtn) {
    levelBtn.addEventListener("click", () => {
      loadLevel(state.level === 1 ? 2 : 1);
    });
  }

  if (restartBtn) {
    restartBtn.addEventListener("click", replayLevel);
  }

  if (diffBtn) {
    diffBtn.addEventListener("click", cycleDifficulty);
  }

  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") {
      state.spaceDrawing = false;
    }
    setKeyState(e.code, false);
  });

  window.addEventListener("resize", resize);

  generateAxisOffsets();
  resize();
  loadLevel(1);
  requestAnimationFrame(loop);
})();
