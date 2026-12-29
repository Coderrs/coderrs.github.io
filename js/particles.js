(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvases = document.querySelectorAll("canvas[data-ribbon]");
  if (!canvases.length) return;

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  }

  const segs = [
    [[34, 168], [22, 154], [28, 136], [52, 128]],
    [[52, 128], [86, 116], [108, 108], [96, 86]],
    [[96, 86], [84, 64], [42, 70], [40, 48]],
    [[40, 48], [38, 28], [70, 22], [96, 28]],
    [[96, 28], [108, 31], [114, 26], [116, 20]]
  ];

  function pointOnRibbon(t) {
    const scaled = Math.min(0.9999, Math.max(0, t)) * segs.length;
    const i = Math.floor(scaled);
    const local = scaled - i;
    const s = segs[i];
    return {
      x: cubic(s[0][0], s[1][0], s[2][0], s[3][0], local),
      y: cubic(s[0][1], s[1][1], s[2][1], s[3][1], local)
    };
  }

  function tangent(t) {
    const a = pointOnRibbon(Math.max(0, t - 0.01));
    const b = pointOnRibbon(Math.min(1, t + 0.01));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function ribbonColor(t, alpha) {
    if (t > 0.9) {
      const g = (t - 0.9) / 0.1;
      return "rgba(" + Math.round(lerp(46, 240, g)) + "," + Math.round(lerp(196, 210, g)) + "," + Math.round(lerp(182, 122, g)) + "," + alpha + ")";
    }
    if (t > 0.45) {
      const g = (t - 0.45) / 0.45;
      return "rgba(" + Math.round(lerp(58, 46, g)) + "," + Math.round(lerp(150, 196, g)) + "," + Math.round(lerp(220, 182, g)) + "," + alpha + ")";
    }
    const g = t / 0.45;
    return "rgba(" + Math.round(lerp(36, 58, g)) + "," + Math.round(lerp(92, 150, g)) + "," + Math.round(lerp(168, 220, g)) + "," + alpha + ")";
  }

  function setup(canvas) {
    const ctx = canvas.getContext("2d", { alpha: true });
    const mode = canvas.getAttribute("data-ribbon");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, particles = [], nodes = [], start = performance.now(), running = true;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
      if (reduce) draw(performance.now());
    }

    function mapPoint(pt) {
      const padX = mode === "hero" ? 0.04 : 0.16;
      const padY = mode === "hero" ? 0.04 : 0.08;
      const sx = (w * (1 - padX * 2)) / 140;
      const sy = (h * (1 - padY * 2)) / 190;
      const scaleBoost = mode === "hero" ? 1.12 : mode === "cinematic" ? 0.92 : mode === "banner" ? 0.72 : 0.9;
      const s = Math.min(sx, sy) * scaleBoost;
      const ox = (w - 140 * s) / 2 + (mode === "hero" ? w * 0.01 : 0);
      let oy = (h - 190 * s) / 2;
      if (mode === "cinematic") oy = h * 0.04;
      if (mode === "pillars") oy = Math.max(4, (h - 190 * s) * 0.15);
      if (mode === "banner") oy = -10;
      return { x: ox + pt.x * s, y: oy + pt.y * s, s: s };
    }

    function build() {
      const mobile = w < 700;
      const count = mode === "hero"
        ? (mobile ? 2400 : 4200)
        : mode === "pillars"
          ? (mobile ? 1800 : 3000)
          : (mobile ? 2000 : 3400);
      particles = [];
      const strands = mode === "hero" ? 9 : 7;
      for (let i = 0; i < count; i++) {
        const t = (i / count + Math.random() * 0.004) % 1;
        const n = tangent(t);
        const strand = (i % strands) - (strands - 1) / 2;
        const jitter = (Math.random() - 0.5) * 4.4;
        const spread = strand * (mode === "hero" ? 4.1 : 3.2) + jitter;
        particles.push({
          t: Math.min(0.999, t + Math.random() * 0.01),
          ox: -n.y * spread,
          oy: n.x * spread,
          r: Math.random() * 0.85 + 0.4,
          tw: Math.random() * Math.PI * 2,
          glow: Math.random() > 0.55
        });
      }
      nodes = [];
      if (mode === "cinematic" || mode === "banner" || mode === "pillars") {
        const nCount = mobile ? 26 : 46;
        for (let i = 0; i < nCount; i++) {
          nodes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 1.2 + 0.5
          });
        }
      }
    }

    function drawConstellation() {
      ctx.save();
      ctx.strokeStyle = "rgba(46, 196, 182, 0.12)";
      ctx.fillStyle = "rgba(120, 190, 220, 0.45)";
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          if (dx * dx + dy * dy < 14000) {
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
        ctx.beginPath();
        ctx.arc(nodes[i].x, nodes[i].y, nodes[i].r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function draw(now) {
      if (!running) return;
      const elapsed = (now - start) / 1000;
      const progress = reduce ? 1 : Math.min(1, elapsed / 2.4);
      ctx.clearRect(0, 0, w, h);
      if (nodes.length) drawConstellation();

      const headT = progress;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = mode === "hero" ? 22 : 16;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(15, 139, 141, 0.18)";
      ctx.beginPath();
      for (let i = 0; i <= 90; i++) {
        const t = (i / 90) * headT;
        const mapped = mapPoint(pointOnRibbon(t));
        if (i === 0) ctx.moveTo(mapped.x, mapped.y);
        else ctx.lineTo(mapped.x, mapped.y);
      }
      ctx.stroke();

      particles.forEach(function (p) {
        if (p.t > headT) return;
        const src = pointOnRibbon(p.t);
        const mapped = mapPoint(src);
        const x = mapped.x + p.ox;
        const y = mapped.y + p.oy;
        let fade = 1;
        if (mode === "pillars") {
          const edge = h * 0.82;
          if (y > edge) fade = Math.max(0, 1 - (y - edge) / (h * 0.18));
        }
        if (fade <= 0.02) return;
        const pulse = reduce ? 0.9 : 0.7 + 0.3 * Math.sin(elapsed * 2.2 + p.tw);
        const alpha = pulse * fade;
        if (p.glow) {
          ctx.fillStyle = ribbonColor(p.t, alpha * 0.22);
          ctx.beginPath();
          ctx.arc(x, y, p.r * 4.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = ribbonColor(p.t, alpha);
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      const head = mapPoint(pointOnRibbon(headT));
      const glow = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, mode === "hero" ? 36 : 28);
      glow.addColorStop(0, "rgba(255, 232, 150, 0.98)");
      glow.addColorStop(0.28, "rgba(212, 167, 44, 0.62)");
      glow.addColorStop(1, "rgba(212, 167, 44, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(head.x, head.y, mode === "hero" ? 36 : 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F6DC86";
      ctx.beginPath();
      ctx.arc(head.x, head.y, mode === "hero" ? 8 : 7, 0, Math.PI * 2);
      ctx.fill();

      if (!reduce) requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize);
    if (!reduce) requestAnimationFrame(draw);

    document.addEventListener("visibilitychange", function () {
      running = !document.hidden;
      if (running && !reduce) requestAnimationFrame(draw);
    });
  }

  canvases.forEach(setup);
})();
