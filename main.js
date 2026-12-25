(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const config = {
    symmetry: 8,
    ringRadiusRatio: 0.34,
  };

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    cx: 0,
    cy: 0,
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

    state.cx = state.width / 2;
    state.cy = state.height / 2;
  }

  function update(dt) {
    state.time += dt;
  }

  function drawBackground() {
    ctx.clearRect(0, 0, state.width, state.height);

    const radius = Math.min(state.width, state.height) * config.ringRadiusRatio;

    // Subtle concentric rings
    ctx.save();
    ctx.translate(state.cx, state.cy);
    ctx.strokeStyle = "rgba(130, 155, 255, 0.12)";
    ctx.lineWidth = 1;

    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, (radius * i) / 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Radial symmetry axes
    const step = (Math.PI * 2) / config.symmetry;
    for (let i = 0; i < config.symmetry; i++) {
      const angle = i * step;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * radius * 1.15, Math.sin(angle) * radius * 1.15);
      ctx.stroke();
    }

    // Center pivot
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#9cb4ff";
    ctx.fill();
    ctx.restore();
  }

  function drawSymmetryPreview() {
    const radius = Math.min(state.width, state.height) * config.ringRadiusRatio;
    const step = (Math.PI * 2) / config.symmetry;

    let dx = Math.cos(state.time * 0.7) * (radius * 0.6);
    let dy = Math.sin(state.time * 1.1) * (radius * 0.45);

    if (state.pointer.active) {
      dx = state.pointer.x - state.cx;
      dy = state.pointer.y - state.cy;
    }

    const r = Math.hypot(dx, dy);
    const baseAngle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(state.cx, state.cy);

    for (let i = 0; i < config.symmetry; i++) {
      const angle = baseAngle + i * step;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      const hue = (i * (360 / config.symmetry) + state.time * 30) % 360;

      // Subtle guide arm from center
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x, y);
      ctx.strokeStyle = `hsla(${hue}, 85%, 70%, 0.25)`;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Symmetric stylus node
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = `hsl(${hue}, 90%, 72%)`;
      ctx.fill();
    }

    ctx.restore();
  }

  function render() {
    drawBackground();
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
