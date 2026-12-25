(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Offscreen cache for the stained-glass rose window
  const bgCanvas = document.createElement("canvas");
  const bgCtx = bgCanvas.getContext("2d");

  const config = {
    symmetry: 12,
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
  };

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

  function drawSymmetryPreview() {
    const step = (Math.PI * 2) / config.symmetry;

    let dx = Math.cos(state.time * 0.65) * (state.radius * 0.48);
    let dy = Math.sin(state.time * 1.05) * (state.radius * 0.42);

    if (state.pointer.active) {
      dx = state.pointer.x - state.cx;
      dy = state.pointer.y - state.cy;
    }

    const r = Math.min(Math.hypot(dx, dy), state.radius * 0.96);
    const baseAngle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(state.cx, state.cy);

    for (let i = 0; i < config.symmetry; i++) {
      const angle = baseAngle + i * step;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      const hue = (i * (360 / config.symmetry) + state.time * 28) % 360;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x, y);
      ctx.strokeStyle = `hsla(${hue}, 85%, 74%, 0.28)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = `hsl(${hue}, 92%, 78%)`;
      ctx.fill();
    }

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);
    ctx.drawImage(bgCanvas, 0, 0, state.width, state.height);
    drawAmbientShimmer();
    drawSymmetryPreview();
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

  canvas.addEventListener("pointerleave", () => {
    state.pointer.active = false;
  });

  window.addEventListener("resize", resize);

  resize();
  requestAnimationFrame(loop);
})();
