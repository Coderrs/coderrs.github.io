(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lowPower = window.innerWidth < 760 || ((navigator.hardwareConcurrency || 8) <= 4 && window.innerWidth < 980);
  const frameMs = 1000 / 30;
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
    let lastFrame = 0;
    let started = false;
    const heroDrawMs = 2400;
    let heroDraw = mode === "hero" && !reduce ? 0 : 1;
    let heroReadySent = false;
    let orbPulseUntil = 0;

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
      if (mode === "hero") return w < 700 ? 54 : 74;
      if (mode === "cinematic") return w < 700 ? 52 : 78;
      if (mode === "pillars") return w < 700 ? 36 : 56;
      return 48;
    }

    function taper(t) {
      if (mode === "hero") {
        if (t < 0.1) return 0.42 + t * 6.2;
        return 1.18 - t * 0.28;
      }
      return 0.86 + 0.14 * t;
    }

    function hash(n) {
      const x = Math.sin(n * 127.1) * 43758.5453;
      return x - Math.floor(x);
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
          width: mobile ? 26 : 44
        });
      });
    }

    function build() {
      const mobile = w < 700 || lowPower;
      sparks = [];
      const sparkCount = mobile ? 10 : 36;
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
        const nCount = mobile ? 28 : 110;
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
        const n = mobile ? 36 : 140;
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
        const tw = reduce ? 0.9 : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed * 2.1 + a.tw));
        ctx.fillStyle = rgba(120, 200, 240, 0.16 * tw);
        ctx.beginPath();
        ctx.arc(ax, ay, a.r * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(214, 236, 255, 0.92 * tw);
        ctx.beginPath();
        ctx.arc(ax, ay, a.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawSubtleGlow(width) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "butt";
      ctx.lineJoin = "round";
      ctx.strokeStyle = mode === "cinematic" ? "rgba(46, 196, 182, 0.045)" : "rgba(32, 140, 170, 0.04)";
      ctx.lineWidth = width * 0.72;
      ctx.beginPath();
      for (let i = 0; i < lut.length; i++) {
        const t = i / (lut.length - 1);
        if (mode === "hero" && t > heroDraw) break;
        if (t < 0.05) continue;
        if (i === 0 || t < 0.06) ctx.moveTo(lut[i].x, lut[i].y);
        else ctx.lineTo(lut[i].x, lut[i].y);
      }
      ctx.stroke();
      if (mode === "cinematic") {
        ctx.strokeStyle = "rgba(90, 220, 214, 0.05)";
        ctx.lineWidth = width * 0.28;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawDotRibbon(elapsed, width, mask) {
      const mobile = w < 700 || lowPower;
      const strands = mode === "cinematic" ? (mobile ? 14 : 44) : mode === "hero" ? (mobile ? 14 : 40) : (mobile ? 10 : 30);
      const steps = mode === "hero" ? (mobile ? 120 : 340) : (mobile ? 100 : 300);
      const flow = reduce ? 0 : elapsed * 0.035;
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      for (let s = 0; s < strands; s++) {
        const strand = (s / (strands - 1) - 0.5) * 2;
        const edge = Math.abs(strand);
        for (let i = 0; i < steps; i++) {
          const seed = s * 97 + i * 13;
          let t = (i / steps + flow + hash(seed) * 0.01) % 1;
          if (mode === "hero" && t > heroDraw) continue;
          if (mode === "hero" && t < 0.07 && hash(seed + 3) > t / 0.07) continue;
          const pt = pathPoint(t);
          const scatter = mode === "hero" && t < 0.16 ? (0.16 - t) * 18 : 0;
          const jitter = (hash(seed + 5) - 0.5) * (1.1 + scatter);
          const offset = strand * width * 0.5 * taper(t) + jitter;
          const x = pt.x + pt.nx * offset;
          const y = pt.y + pt.ny * offset;
          if (inMask(mask, x, y)) continue;
          const rgb = ribbonRGB(t);
          let alpha = 0.4 + hash(seed + 9) * 0.5;
          if (mode === "cinematic") alpha *= 0.72 + edge * 0.45;
          if (t < 0.12) alpha *= 0.25 + t * 5.5;
          const size = 1 + hash(seed + 11) * 0.5;
          ctx.fillStyle = rgba(rgb[0], rgb[1], rgb[2], alpha);
          ctx.fillRect(x, y, size, size);
        }
      }
      ctx.restore();

      if (mode === "hero" || mode === "pillars" || mode === "banner") {
        ctx.save();
        ctx.globalCompositeOperation = "source-over";
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const chunks = 10;
        for (let c = 0; c < chunks; c++) {
          const i0 = Math.floor((c / chunks) * (lut.length - 1));
          const i1 = Math.floor(((c + 1) / chunks) * (lut.length - 1));
          const tMid = (c + 0.5) / chunks;
          if (mode === "hero" && tMid > heroDraw) continue;
          const warm = tMid > 0.7 ? 1 : 0.82;
          ctx.strokeStyle = rgba(212, 167, 44, (0.55 + tMid * 0.4) * warm);
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          for (let i = i0; i <= i1; i++) {
            const tLine = i / (lut.length - 1);
            if (mode === "hero" && tLine > heroDraw) break;
            if (i === i0) ctx.moveTo(lut[i].x, lut[i].y);
            else ctx.lineTo(lut[i].x, lut[i].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawSparks(elapsed, mask) {
      if (mode === "cinematic") return;
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      sparks.forEach(function (p) {
        const t = reduce ? p.t : (p.t + elapsed * p.sp) % 1;
        if (mode === "hero" && t > heroDraw) return;
        const pt = pathPoint(t);
        const x = pt.x + pt.nx * p.o;
        const y = pt.y + pt.ny * p.o;
        if (inMask(mask, x, y)) return;
        ctx.fillStyle = rgba(212, 167, 44, 0.7);
        ctx.fillRect(x, y, 1.3, 1.3);
      });
      ctx.restore();
    }

    function drawOrb(now) {
      if (mode === "hero" && heroDraw < 0.96) return;
      const head = pathPoint(1);
      const base = mode === "hero" ? (w < 700 ? 15 : 20) : mode === "cinematic" ? (w < 700 ? 16 : 22) : 14;
      let pulse = 1;
      if (mode === "hero" && orbPulseUntil && now < orbPulseUntil && !reduce) {
        pulse = 1 + 0.18 * Math.sin(((orbPulseUntil - now) / 700) * Math.PI * 4);
      }
      const radius = base * pulse;
      const appear = mode === "hero" ? Math.min(1, (heroDraw - 0.96) / 0.04) : 1;
      ctx.save();
      ctx.globalAlpha = appear;
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(head.x, head.y, radius * 0.15, head.x, head.y, radius * 2.8);
      halo.addColorStop(0, "rgba(232, 176, 48, 0.72)");
      halo.addColorStop(0.32, "rgba(212, 167, 44, 0.38)");
      halo.addColorStop(0.7, "rgba(184, 122, 28, 0.12)");
      halo.addColorStop(1, "rgba(168, 104, 20, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius * 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = appear;
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "#E0B03A";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      const core = ctx.createRadialGradient(head.x - radius * 0.18, head.y - radius * 0.18, 1, head.x, head.y, radius * 0.7);
      core.addColorStop(0, "#F0C45A");
      core.addColorStop(0.55, "#D4A72C");
      core.addColorStop(1, "#B8861E");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function orbClientPoint() {
      const head = pathPoint(1);
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + head.x,
        y: rect.top + head.y,
        radius: mode === "hero" ? (w < 700 ? 15 : 20) : 16
      };
    }

    function announceHeroReady() {
      if (mode !== "hero" || heroReadySent) return;
      heroReadySent = true;
      const detail = { getOrb: orbClientPoint };
      window.AVC5_HERO = window.AVC5_HERO || {};
      window.AVC5_HERO.getOrb = orbClientPoint;
      window.AVC5_HERO.ready = true;
      window.AVC5_HERO.pulse = function () {
        orbPulseUntil = performance.now() + 900;
        kick();
      };
      document.dispatchEvent(new CustomEvent("avc5:hero-ribbon-ready", { detail: detail }));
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
      const flow = reduce ? 0 : elapsed * 0.08;
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      streams.forEach(function (stream, sIdx) {
        const strands = 11;
        const steps = 70;
        for (let s = 0; s < strands; s++) {
          const strand = (s / (strands - 1) - 0.5) * 2;
          const gold = stream.gold && (s === 4 || s === 6);
          for (let i = 0; i < steps; i++) {
            const seed = sIdx * 40 + s * 17 + i;
            const t = (i / steps + flow + hash(seed) * 0.02) % 1;
            const p = streamPoint(stream, t);
            const spread = stream.width * 0.5 * (0.28 + 0.72 * t);
            const jitter = (hash(seed + 4) - 0.5) * 1.4;
            const x = p.x + p.nx * (strand * spread + jitter);
            const y = p.y + p.ny * (strand * spread);
            if (inMask(mask, x, y)) continue;
            const alpha = 0.3 + hash(seed + 8) * 0.5;
            const size = 1 + hash(seed + 2) * 0.5;
            if (gold) ctx.fillStyle = rgba(224, 176, 58, Math.min(1, alpha + 0.2));
            else ctx.fillStyle = rgba(56, 186, 196, alpha);
            ctx.fillRect(x, y, size, size);
          }
        }

        const glow = ctx.createRadialGradient(stream.target.x, stream.target.y, 2, stream.target.x, stream.target.y, 42);
        glow.addColorStop(0, stream.gold ? "rgba(212,167,44,0.28)" : "rgba(46,196,182,0.26)");
        glow.addColorStop(1, "rgba(46,196,182,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(stream.target.x, stream.target.y, 42, 0, Math.PI * 2);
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
      if (!reduce && now - lastFrame < frameMs) {
        raf = requestAnimationFrame(draw);
        return;
      }
      lastFrame = now;
      const elapsed = (now - start) / 1000;
      if (mode === "hero" && !reduce) {
        heroDraw = Math.min(1, (now - start) / heroDrawMs);
      }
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

      drawSubtleGlow(width);
      drawDotRibbon(elapsed, width, mask);
      drawSparks(elapsed, mask);
      if (mode === "pillars") ctx.restore();
      drawStreams(elapsed, mask);
      drawOutflow(elapsed);
      drawOrb(now);
      if (mode === "hero" && heroDraw >= 1) announceHeroReady();

      if (!reduce) raf = requestAnimationFrame(draw);
    }

    function kick() {
      if (reduce) {
        heroDraw = 1;
        draw(performance.now());
        return;
      }
      if (running && visible) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(draw);
      }
    }

    if (mode === "hero") {
      window.AVC5_HERO = window.AVC5_HERO || {};
      window.AVC5_HERO.getOrb = orbClientPoint;
      window.AVC5_HERO.ready = false;
      window.AVC5_HERO.pulse = function () {
        orbPulseUntil = performance.now() + 900;
        kick();
      };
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

    function startWhenReady() {
      if (started) return;
      started = true;
      start = performance.now();
      kick();
    }

    if (reduce) {
      startWhenReady();
    } else if ("requestIdleCallback" in window) {
      requestIdleCallback(startWhenReady, { timeout: 900 });
    } else {
      requestAnimationFrame(function () {
        requestAnimationFrame(startWhenReady);
      });
    }
  }

  canvases.forEach(setup);
})();
