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

    shard.vx = (shard.x - prevX) / Math.max(dt, 0.0001);
    shard.vy = (shard.y - prevY) / Math.max(dt, 0.0001);

    const speed = Math.hypot(shard.vx, shard.vy);
    if (speed > 4) {
      shard.angle = Math.atan2(shard.vy, shard.vx);
    } else {
      shard.angle = Math.atan2(shard.y, shard.x);
    }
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

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);
    ctx.drawImage(bgCanvas, 0, 0, state.width, state.height);
    drawAmbientShimmer();
    drawPantograph();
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

  function setKeyState(code, isDown) {
    if (code === "ArrowUp" || code === "KeyW") state.keys.up = isDown;
    if (code === "ArrowDown" || code === "KeyS") state.keys.down = isDown;
    if (code === "ArrowLeft" || code === "KeyA") state.keys.left = isDown;
    if (code === "ArrowRight" || code === "KeyD") state.keys.right = isDown;
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    setKeyState(e.code, true);
  });

  window.addEventListener("keyup", (e) => {
    setKeyState(e.code, false);
  });

  window.addEventListener("resize", resize);

  resize();
  requestAnimationFrame(loop);
})();
