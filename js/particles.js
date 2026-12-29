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

  function setup(canvas) {
    const ctx = canvas.getContext("2d", { alpha: true });
    const mode = canvas.getAttribute("data-ribbon");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, particles = [], nodes = [], start = performance.now();

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }

    function mapPoint(pt) {
      const padX = mode === "hero" ? 0.08 : 0.18;
      const padY = mode === "hero" ? 0.06 : 0.08;
      const sx = (w * (1 - padX * 2)) / 140;
      const sy = (h * (1 - padY * 2)) / 190;
      const s = Math.min(sx, sy) * (mode === "cinematic" ? 0.92 : mode === "banner" ? 0.72 : mode === "pillars" ? 0.72 : 1);
      const ox = (w - 140 * s) / 2 + (mode === "hero" ? w * 0.02 : 0);
      let oy = (h - 190 * s) / 2;
      if (mode === "cinematic") oy = h * 0.04;
      if (mode === "pillars") oy = h * 0.02;
      if (mode === "banner") oy = -10;
      return { x: ox + pt.x * s, y: oy + pt.y * s, s: s };
    }

    function build() {
      const count = mode === "hero" ? (w < 500 ? 900 : 1600) : (w < 700 ? 1100 : 1900);
      particles = [];
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const n = tangent(t);
        const spread = (Math.random() - 0.5) * (mode === "pillars" ? 14 : 22);
        particles.push({
          t: t,
          ox: -n.y * spread,
          oy: n.x * spread,
          r: Math.random() * 1.8 + 0.9,
          tw: Math.random() * Math.PI * 2,
          gold: t > 0.9
        });
      }
      nodes = [];
      if (mode === "cinematic" || mode === "banner" || mode === "pillars") {
        const nCount = w < 700 ? 28 : 48;
        for (let i = 0; i < nCount; i++) {
          nodes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 1.4 + 0.6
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
      const elapsed = (now - start) / 1000;
      const progress = reduce ? 1 : Math.min(1, elapsed / 2.4);
      ctx.clearRect(0, 0, w, h);
      if (nodes.length) drawConstellation();

      const headT = progress;
      ctx.save();
      ctx.lineWidth = mode === "hero" ? 10 : 14;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(15, 139, 141, 0.18)";
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = (i / 80) * headT;
        const mapped = mapPoint(pointOnRibbon(t));
        if (i === 0) ctx.moveTo(mapped.x, mapped.y);
        else ctx.lineTo(mapped.x, mapped.y);
      }
      ctx.stroke();
      ctx.restore();
      particles.forEach(function (p) {
        if (p.t > headT) return;
        const src = pointOnRibbon(p.t);
        const mapped = mapPoint(src);
        let x = mapped.x + p.ox;
        let y = mapped.y + p.oy;
        if (mode === "pillars" && p.t < 0.22) {
          const fan = (0.22 - p.t) / 0.22;
          const lane = Math.floor(p.t * 40) % 5;
          x += (lane - 2) * fan * w * 0.08;
          y += fan * h * 0.18;
        }
        const pulse = reduce ? 0.85 : 0.65 + 0.35 * Math.sin(elapsed * 2 + p.tw);
        const color = p.gold
          ? "rgba(212, 167, 44," + pulse + ")"
          : p.t > 0.55
            ? "rgba(46, 196, 182," + pulse + ")"
            : "rgba(70, 150, 210," + pulse + ")";
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      const head = mapPoint(pointOnRibbon(headT));
      const glow = ctx.createRadialGradient(head.x, head.y, 2, head.x, head.y, 28);
      glow.addColorStop(0, "rgba(255, 220, 120, 0.95)");
      glow.addColorStop(0.35, "rgba(212, 167, 44, 0.55)");
      glow.addColorStop(1, "rgba(212, 167, 44, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F0D27A";
      ctx.beginPath();
      ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
      ctx.fill();

      if (!reduce) requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize);
    requestAnimationFrame(draw);
  }

  canvases.forEach(setup);
})();
