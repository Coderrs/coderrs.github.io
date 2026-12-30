(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvases = document.querySelectorAll("canvas[data-ribbon]");
  if (!canvases.length) return;

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  }

  const PATH = [
    [[18, 90], [14, 80], [24, 72], [38, 70]],
    [[38, 70], [62, 66], [80, 60], [74, 48]],
    [[74, 48], [68, 38], [40, 42], [34, 30]],
    [[34, 30], [28, 18], [50, 10], [68, 12]],
    [[68, 12], [78, 13], [84, 10], [88, 8]]
  ];

  const HERO_PATH = [
    [[1, 96], [4, 100], [12, 98], [22, 92]],
    [[24, 90], [34, 82], [46, 84], [54, 76]],
    [[54, 76], [66, 66], [78, 68], [74, 56]],
    [[74, 56], [70, 46], [52, 50], [48, 40]],
    [[48, 40], [44, 30], [58, 24], [70, 22]],
    [[70, 22], [80, 20], [86, 16], [90, 14]]
  ];

  function pathFor(mode) {
    return mode === "hero" ? HERO_PATH : PATH;
  }

  function pointOn(path, t) {
    const scaled = Math.min(0.9999, Math.max(0, t)) * path.length;
    const i = Math.floor(scaled);
    const local = scaled - i;
    const s = path[i];
    return {
      x: cubic(s[0][0], s[1][0], s[2][0], s[3][0], local),
      y: cubic(s[0][1], s[1][1], s[2][1], s[3][1], local)
    };
  }

  function tangentOn(path, t) {
    const a = pointOn(path, Math.max(0, t - 0.008));
    const b = pointOn(path, Math.min(1, t + 0.008));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function rgba(r, g, b, a) {
    return "rgba(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + "," + a + ")";
  }

  function ribbonRGB(t) {
    if (t > 0.72) {
      const g = (t - 0.72) / 0.28;
      return [lerp(36, 62, g), lerp(150, 206, g), lerp(210, 196, g)];
    }
    if (t > 0.38) {
      const g = (t - 0.38) / 0.34;
      return [lerp(32, 36, g), lerp(118, 150, g), lerp(196, 210, g)];
    }
    const g = t / 0.38;
    return [lerp(24, 32, g), lerp(72, 118, g), lerp(158, 196, g)];
  }

  function setup(canvas) {
    const ctx = canvas.getContext("2d", { alpha: true });
    const mode = canvas.getAttribute("data-ribbon");
    const path = pathFor(mode);
    const mobileHint = window.innerWidth < 760;
    const dpr = Math.min(window.devicePixelRatio || 1, mobileHint ? 1.5 : 2);
    let w = 0;
    let h = 0;
    let lut = [];
    let sparks = [];
    let streams = [];
    let outflow = [];
    let nodes = [];
    let start = performance.now();
    let running = true;
    let visible = true;
    let raf = 0;

    function pathPoint(t) {
      const i = clamp(t, 0, 1) * (lut.length - 1);
      const a = Math.floor(i);
      const b = Math.min(lut.length - 1, a + 1);
      const f = i - a;
      const p0 = lut[a];
      const p1 = lut[b];
      return {
        x: lerp(p0.x, p1.x, f),
        y: lerp(p0.y, p1.y, f),
        nx: lerp(p0.nx, p1.nx, f),
        ny: lerp(p0.ny, p1.ny, f)
      };
    }

    function mapUnit(pt) {
      const box = modeBox();
      return { x: box.x + pt.x * box.s, y: box.y + pt.y * box.s };
    }

    function modeBox() {
      if (mode === "hero") {
        if (w < 700) {
          const band = Math.min(h * 0.52, 430);
          const s = Math.min(w / 108, band / 112) * 0.96;
          return { x: (w - 100 * s) * 0.46, y: 6, s: s };
        }
        const s = Math.min(w / 118, h / 108) * 1.02;
        return { x: w * 0.22, y: Math.max(0, (h - 100 * s) * 0.04), s: s };
      }
      if (mode === "cinematic") {
        const s = Math.min(w / 188, h / 168) * (w < 700 ? 0.88 : 1);
        return { x: (w - 100 * s) / 2, y: h * 0.02, s: s };
      }
      if (mode === "pillars") {
        const s = Math.min(w / 300, 150) * (w < 700 ? 0.74 : 1);
        return { x: (w - 100 * s) / 2, y: 8, s: s };
      }
      const s = Math.min(w / 170, h / 150) * 0.78;
      return { x: (w - 100 * s) / 2, y: 6, s: s };
    }

    function ribbonWidth() {
      if (mode === "hero") return w < 700 ? 46 : 72;
      if (mode === "cinematic") return w < 700 ? 54 : 88;
      if (mode === "pillars") return w < 700 ? 34 : 52;
      return 46;
    }

    function taper(t) {
      if (mode !== "hero") return 0.72 + 0.28 * t;
      if (t < 0.22) return 0.18 + (t / 0.22) * 0.62;
      return 0.8 + 0.2 * t;
    }

    function rebuildLUT() {
      lut = [];
      const n = 320;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const mapped = mapUnit(pointOn(path, t));
        const tan = tangentOn(path, t);
        lut.push({
          x: mapped.x,
          y: mapped.y,
          nx: -tan.y,
          ny: tan.x
        });
      }
    }

    function headingMask() {
      if (mode !== "pillars") return null;
      const head = document.querySelector(".pillars .section-head");
      if (!head) return null;
      const cr = canvas.getBoundingClientRect();
      const title = head.querySelector("h2");
      const sub = head.querySelector("p");
      const boxes = [title, sub].filter(Boolean).map(function (el) {
        return el.getBoundingClientRect();
      });
      const left = Math.min.apply(null, boxes.map(function (b) { return b.left; }));
      const right = Math.max.apply(null, boxes.map(function (b) { return b.right; }));
      const top = Math.min.apply(null, boxes.map(function (b) { return b.top; }));
      const bottom = Math.max.apply(null, boxes.map(function (b) { return b.bottom; }));
      return {
        x: left - cr.left - 18,
        y: top - cr.top - 12,
        w: right - left + 36,
        h: bottom - top + 24
      };
    }

    function inMask(mask, x, y) {
      return mask && x >= mask.x && x <= mask.x + mask.w && y >= mask.y && y <= mask.y + mask.h;
    }

    function cardTargets() {
      const cards = document.querySelectorAll(".pillar-card");
      const cr = canvas.getBoundingClientRect();
      return Array.prototype.map.call(cards, function (card) {
        const r = card.getBoundingClientRect();
        return {
          x: r.left + r.width / 2 - cr.left,
          y: r.top - cr.top + 2
        };
      });
    }

    function buildStreams() {
      streams = [];
      if (mode !== "pillars") return;
      const targets = cardTargets();
      if (!targets.length) return;
      const head = document.querySelector(".pillars .section-head");
      const cr = canvas.getBoundingClientRect();
      const headBottom = head ? head.getBoundingClientRect().bottom - cr.top + 8 : h * 0.5;
      const neck = { x: w / 2, y: headBottom };
      const mobile = w < 700;
      targets.forEach(function (target, idx) {
        const fan = (idx - (targets.length - 1) / 2);
        const start = { x: neck.x + fan * (mobile ? 3 : 10), y: neck.y };
        const ctrl1 = {
          x: lerp(start.x, target.x, 0.12) + fan * (mobile ? 4 : 10),
          y: lerp(start.y, target.y, 0.48)
        };
        const ctrl2 = {
          x: lerp(start.x, target.x, 0.78),
          y: lerp(start.y, target.y, 0.86)
        };
        const pts = [];
        for (let i = 0; i <= 56; i++) {
          const t = i / 56;
          const u = 1 - t;
          pts.push({
            x: u * u * u * start.x + 3 * u * u * t * ctrl1.x + 3 * u * t * t * ctrl2.x + t * t * t * target.x,
            y: u * u * u * start.y + 3 * u * u * t * ctrl1.y + 3 * u * t * t * ctrl2.y + t * t * t * target.y
          });
        }
        streams.push({
          pts: pts,
          target: target,
          gold: idx === 1 || idx === 3,
          width: mobile ? 16 : 26
        });
      });
    }

    function build() {
      const mobile = w < 700;
      sparks = [];
      const sparkCount = mobile ? 18 : 36;
      for (let i = 0; i < sparkCount; i++) {
        sparks.push({
          t: Math.random(),
          o: (Math.random() - 0.5) * 3.2,
          sp: 0.05 + Math.random() * 0.06,
          r: Math.random() * 0.7 + 0.4
        });
      }
      nodes = [];
      if (mode === "cinematic" || mode === "pillars" || mode === "banner") {
        const nCount = mobile ? 54 : 110;
        for (let i = 0; i < nCount; i++) {
          nodes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 1.5 + 0.5,
            tw: Math.random() * Math.PI * 2,
            d: 0.4 + Math.random() * 0.8
          });
        }
      }
      outflow = [];
      if (mode === "cinematic") {
        const n = mobile ? 70 : 140;
        const tail = pathPoint(0.04);
        for (let i = 0; i < n; i++) {
          outflow.push({
            x: tail.x + (Math.random() - 0.5) * ribbonWidth() * 0.8,
            y: tail.y + Math.random() * Math.max(40, h - tail.y),
            sp: 22 + Math.random() * 40,
            r: Math.random() * 0.8 + 0.35,
            drift: (Math.random() - 0.5) * 10
          });
        }
      }
      buildStreams();
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildLUT();
      build();
      if (reduce) draw(performance.now());
    }

    function drawConstellation(elapsed) {
      if (!nodes.length) return;
      const scroll = window.scrollY || 0;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const ax = a.x + Math.sin(elapsed * 0.15 + a.tw) * 6 * a.d + (reduce ? 0 : scroll * 0.012 * a.d);
        const ay = a.y + Math.cos(elapsed * 0.12 + a.tw) * 4 * a.d;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const bx = b.x + Math.sin(elapsed * 0.15 + b.tw) * 6 * b.d + (reduce ? 0 : scroll * 0.012 * b.d);
          const by = b.y + Math.cos(elapsed * 0.12 + b.tw) * 4 * b.d;
          const dx = ax - bx;
          const dy = ay - by;
          const dist2 = dx * dx + dy * dy;
          if (dist2 < 18000) {
            ctx.strokeStyle = rgba(110, 200, 240, 0.26 * (1 - dist2 / 18000));
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
        const tw = reduce ? 0.8 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.1 + a.tw));
        ctx.fillStyle = rgba(190, 230, 255, 0.72 * tw);
        ctx.beginPath();
        ctx.arc(ax, ay, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function strokeChunks(offset, lineWidth, alpha, colorAt, glow) {
      const chunks = 8;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (glow) {
        ctx.shadowBlur = glow;
        ctx.shadowColor = "rgba(46, 196, 182, 0.35)";
      }
      for (let c = 0; c < chunks; c++) {
        const i0 = Math.floor((c / chunks) * (lut.length - 1));
        const i1 = Math.floor(((c + 1) / chunks) * (lut.length - 1));
        const tMid = (c + 0.5) / chunks;
        const fade = mode === "hero" && tMid < 0.18 ? 0.25 + tMid * 3 : 1;
        const rgb = colorAt(tMid);
        ctx.strokeStyle = rgba(rgb[0], rgb[1], rgb[2], alpha * fade);
        ctx.lineWidth = lineWidth * taper(tMid);
        ctx.beginPath();
        for (let i = i0; i <= i1; i++) {
          const p = lut[i];
          const x = p.x + p.nx * offset * taper(i / (lut.length - 1));
          const y = p.y + p.ny * offset * taper(i / (lut.length - 1));
          if (i === i0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawVolumetric(width) {
      strokeChunks(0, width * 1.45, 0.05, function (t) { return ribbonRGB(t); }, 18);
      strokeChunks(0, width * 0.88, 0.08, function (t) { return ribbonRGB(Math.min(1, t + 0.08)); }, 10);
      strokeChunks(0, width * 0.36, 0.12, function () { return [70, 210, 206]; }, 6);
    }

    function drawFilaments(elapsed, width) {
      const strands = mode === "cinematic" ? 34 : mode === "hero" ? 30 : 22;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let s = 0; s < strands; s++) {
        const strand = (s / (strands - 1) - 0.5) * 2;
        const chunks = 6;
        for (let c = 0; c < chunks; c++) {
          const i0 = Math.floor((c / chunks) * (lut.length - 1));
          const i1 = Math.floor(((c + 1) / chunks) * (lut.length - 1));
          const tMid = (c + 0.5) / chunks;
          const fade = mode === "hero" && tMid < 0.2 ? 0.2 + tMid * 3.2 : 1;
          const rgb = ribbonRGB(tMid);
          const flow = reduce ? 0 : 0.04 * Math.sin(elapsed * 1.4 + s * 0.4 + tMid * 8);
          ctx.strokeStyle = rgba(rgb[0], rgb[1], rgb[2], (0.34 + (1 - Math.abs(strand)) * 0.16) * fade);
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          for (let i = i0; i <= i1; i++) {
            const p = lut[i];
            const tt = i / (lut.length - 1);
            const wobble = reduce ? 0 : Math.sin(elapsed * 1.3 + i * 0.05 + s) * 0.45;
            const x = p.x + p.nx * (strand * width * 0.46 * taper(tt) + wobble + flow);
            const y = p.y + p.ny * (strand * width * 0.46 * taper(tt) + wobble);
            if (i === i0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();

      strokeChunks(0, 1.5, 0.95, function () { return [246, 214, 110]; }, 7);
    }

    function drawSparks(elapsed, mask) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      sparks.forEach(function (p) {
        const t = reduce ? p.t : (p.t + elapsed * p.sp) % 1;
        const pt = pathPoint(t);
        const x = pt.x + pt.nx * p.o;
        const y = pt.y + pt.ny * p.o;
        if (inMask(mask, x, y)) return;
        const fade = mode === "hero" && t < 0.16 ? t / 0.16 : 1;
        ctx.fillStyle = rgba(255, 226, 140, 0.55 * fade);
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawOrb() {
      const head = pathPoint(1);
      const radius = mode === "hero" ? (w < 700 ? 16 : 22) : mode === "cinematic" ? (w < 700 ? 18 : 24) : 15;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(head.x, head.y, radius * 0.2, head.x, head.y, radius * 2.6);
      halo.addColorStop(0, "rgba(255, 220, 130, 0.55)");
      halo.addColorStop(0.35, "rgba(212, 167, 44, 0.22)");
      halo.addColorStop(1, "rgba(212, 167, 44, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius * 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 214, 110, 0.95)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      const core = ctx.createRadialGradient(head.x - radius * 0.2, head.y - radius * 0.2, 1, head.x, head.y, radius * 0.72);
      core.addColorStop(0, "rgba(255, 248, 220, 0.98)");
      core.addColorStop(0.45, "rgba(242, 196, 74, 0.95)");
      core.addColorStop(1, "rgba(196, 140, 36, 0.9)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function streamPoint(stream, t) {
      const i = clamp(t, 0, 1) * (stream.pts.length - 1);
      const a = Math.floor(i);
      const b = Math.min(stream.pts.length - 1, a + 1);
      const f = i - a;
      const p0 = stream.pts[a];
      const p1 = stream.pts[b];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      return {
        x: lerp(p0.x, p1.x, f),
        y: lerp(p0.y, p1.y, f),
        nx: -dy / len,
        ny: dx / len
      };
    }

    function drawStreams(elapsed, mask) {
      if (!streams.length) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      streams.forEach(function (stream) {
        const strands = 9;
        ctx.strokeStyle = stream.gold ? "rgba(46, 196, 182, 0.1)" : "rgba(36, 150, 190, 0.1)";
        ctx.lineWidth = stream.width * 1.3;
        ctx.beginPath();
        stream.pts.forEach(function (p, i) {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        for (let s = 0; s < strands; s++) {
          const strand = (s / (strands - 1) - 0.5) * 2;
          const gold = stream.gold && Math.abs(strand) < 0.28;
          ctx.beginPath();
          for (let i = 0; i < stream.pts.length; i++) {
            const t = i / (stream.pts.length - 1);
            const p = streamPoint(stream, t);
            const spread = stream.width * 0.42 * (0.35 + 0.65 * t);
            const flow = reduce ? 0 : Math.sin(elapsed * 2 + t * 10 + s) * 0.4;
            const x = p.x + p.nx * (strand * spread + flow);
            const y = p.y + p.ny * (strand * spread);
            if (inMask(mask, x, y) && t < 0.2) continue;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = gold ? "rgba(236, 196, 84, 0.72)" : "rgba(78, 206, 210, 0.55)";
          ctx.lineWidth = gold ? 1.45 : 1.05;
          ctx.stroke();
        }

        const glow = ctx.createRadialGradient(stream.target.x, stream.target.y, 2, stream.target.x, stream.target.y, 36);
        glow.addColorStop(0, stream.gold ? "rgba(242,206,96,0.42)" : "rgba(80,230,220,0.4)");
        glow.addColorStop(1, "rgba(46,196,182,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(stream.target.x, stream.target.y, 36, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawOutflow(elapsed) {
      if (!outflow.length) return;
      const tail = pathPoint(0.02);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      outflow.forEach(function (p) {
        const travel = reduce ? 0 : elapsed * p.sp;
        const y = tail.y + ((p.y - tail.y + travel) % Math.max(30, h - tail.y + 10));
        const x = p.x + Math.sin(elapsed * 0.8 + p.drift) * 4;
        ctx.fillStyle = "rgba(110, 214, 224, 0.7)";
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function draw(now) {
      if (!running || !visible) return;
      const elapsed = (now - start) / 1000;
      const width = ribbonWidth();
      const mask = headingMask();
      ctx.clearRect(0, 0, w, h);
      drawConstellation(elapsed);

      if (mode === "pillars") {
        const space = document.querySelector(".pillars-ribbon-space");
        const clipH = space ? space.getBoundingClientRect().height + 18 : h * 0.42;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, clipH);
        ctx.clip();
      }

      drawVolumetric(width);
      drawFilaments(elapsed, width);
      drawSparks(elapsed, mask);
      if (mode === "pillars") ctx.restore();
      drawStreams(elapsed, mask);
      drawOutflow(elapsed);
      drawOrb();

      if (!reduce) raf = requestAnimationFrame(draw);
    }

    function kick() {
      if (reduce) {
        draw(performance.now());
        return;
      }
      if (running && visible) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(draw);
      }
    }

    resize();
    window.addEventListener("resize", resize);
    if (mode === "pillars") {
      window.addEventListener("load", function () {
        rebuildLUT();
        buildStreams();
        if (reduce) draw(performance.now());
      });
    }

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(function (entries) {
        visible = entries[0] && entries[0].isIntersecting;
        if (visible) kick();
      }, { rootMargin: "80px" });
      io.observe(canvas);
    }

    document.addEventListener("visibilitychange", function () {
      running = !document.hidden;
      if (running) kick();
    });

    kick();
  }

  canvases.forEach(setup);
})();
