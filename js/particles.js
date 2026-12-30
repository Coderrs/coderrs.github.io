(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvases = document.querySelectorAll("canvas[data-ribbon]");
  if (!canvases.length) return;

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  }

  const PATH = [
    [[10, 96], [8, 86], [18, 76], [34, 74]],
    [[34, 74], [60, 70], [82, 62], [76, 48]],
    [[76, 48], [70, 36], [38, 40], [32, 28]],
    [[32, 28], [26, 16], [50, 10], [68, 12]],
    [[68, 12], [78, 13], [84, 10], [88, 8]]
  ];

  function pointOnPath(t) {
    const scaled = Math.min(0.9999, Math.max(0, t)) * PATH.length;
    const i = Math.floor(scaled);
    const local = scaled - i;
    const s = PATH[i];
    return {
      x: cubic(s[0][0], s[1][0], s[2][0], s[3][0], local),
      y: cubic(s[0][1], s[1][1], s[2][1], s[3][1], local)
    };
  }

  function tangentOnPath(t) {
    const a = pointOnPath(Math.max(0, t - 0.008));
    const b = pointOnPath(Math.min(1, t + 0.008));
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
    if (t > 0.86) {
      const g = (t - 0.86) / 0.14;
      return [lerp(46, 242, g), lerp(196, 206, g), lerp(186, 96, g)];
    }
    if (t > 0.42) {
      const g = (t - 0.42) / 0.44;
      return [lerp(42, 46, g), lerp(168, 206, g), lerp(214, 186, g)];
    }
    const g = t / 0.42;
    return [lerp(28, 42, g), lerp(78, 168, g), lerp(168, 214, g)];
  }

  function makeSprite(size, inner, outer) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.35, outer);
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    return c;
  }

  const SPRITE_TEAL = makeSprite(32, "rgba(210,255,250,0.95)", "rgba(46,196,182,0.45)");
  const SPRITE_BLUE = makeSprite(32, "rgba(170,220,255,0.95)", "rgba(48,120,210,0.4)");
  const SPRITE_GOLD = makeSprite(32, "rgba(255,244,196,0.98)", "rgba(212,167,44,0.5)");

  function spriteFor(t, gold) {
    if (gold || t > 0.88) return SPRITE_GOLD;
    if (t < 0.38) return SPRITE_BLUE;
    return SPRITE_TEAL;
  }

  function setup(canvas) {
    const ctx = canvas.getContext("2d", { alpha: true });
    const mode = canvas.getAttribute("data-ribbon");
    const mobileHint = window.innerWidth < 760;
    const dpr = Math.min(window.devicePixelRatio || 1, mobileHint ? 1.5 : 2);
    let w = 0;
    let h = 0;
    let lut = [];
    let particles = [];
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
        ny: lerp(p0.ny, p1.ny, f),
        tx: lerp(p0.tx, p1.tx, f),
        ty: lerp(p0.ty, p1.ty, f)
      };
    }

    function mapUnit(pt) {
      const box = modeBox();
      return {
        x: box.x + pt.x * box.s,
        y: box.y + pt.y * box.s
      };
    }

    function modeBox() {
      if (mode === "hero") {
        const s = Math.min(w / 108, h / 112) * (w < 700 ? 0.96 : 1.0);
        return { x: (w - 100 * s) * 0.28, y: Math.max(8, (h - 100 * s) * 0.18), s: s };
      }
      if (mode === "cinematic") {
        const s = Math.min(w / 188, h / 168) * (w < 700 ? 0.88 : 1);
        return { x: (w - 100 * s) / 2, y: h * 0.02, s: s };
      }
      if (mode === "pillars") {
        const s = Math.min(w / 290, 158) * (w < 700 ? 0.74 : 1);
        return { x: (w - 100 * s) / 2, y: 8, s: s };
      }
      const s = Math.min(w / 170, h / 150) * 0.78;
      return { x: (w - 100 * s) / 2, y: 6, s: s };
    }

    function ribbonWidth() {
      if (mode === "hero") return w < 700 ? 52 : 86;
      if (mode === "cinematic") return w < 700 ? 56 : 98;
      if (mode === "pillars") return w < 700 ? 36 : 58;
      return 48;
    }

    function rebuildLUT() {
      lut = [];
      const n = 280;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const src = pointOnPath(t);
        const mapped = mapUnit(src);
        const tan = tangentOnPath(t);
        lut.push({
          x: mapped.x,
          y: mapped.y,
          nx: -tan.y,
          ny: tan.x,
          tx: tan.x,
          ty: tan.y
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
      const headBottom = head ? head.getBoundingClientRect().bottom - cr.top + 10 : h * 0.5;
      const neck = { x: w / 2, y: headBottom };
      const mobile = w < 700;
      const per = mobile ? 80 : 96;
      targets.forEach(function (target, idx) {
        const fan = (idx - (targets.length - 1) / 2) * (w < 700 ? 6 : 14);
        const start = { x: neck.x + (idx - (targets.length - 1) / 2) * (mobile ? 4 : 16), y: neck.y };
        const ctrl1 = {
          x: lerp(start.x, target.x, 0.08) + fan * 0.4,
          y: lerp(start.y, target.y, 0.55)
        };
        const ctrl2 = {
          x: lerp(start.x, target.x, 0.72),
          y: lerp(start.y, target.y, 0.88)
        };
        const pts = [];
        for (let i = 0; i <= 48; i++) {
          const t = i / 48;
          const u = 1 - t;
          pts.push({
            x: u * u * u * start.x + 3 * u * u * t * ctrl1.x + 3 * u * t * t * ctrl2.x + t * t * t * target.x,
            y: u * u * u * start.y + 3 * u * u * t * ctrl1.y + 3 * u * t * t * ctrl2.y + t * t * t * target.y
          });
        }
        const bits = [];
        for (let i = 0; i < per; i++) {
          bits.push({
            t: Math.random(),
            o: (Math.random() - 0.5) * (mobile ? 6 : 8),
            gold: Math.random() > 0.72,
            r: Math.random() * 1.1 + 0.5,
            sp: 0.12 + Math.random() * 0.16
          });
        }
        streams.push({ pts: pts, bits: bits, target: target, gold: idx === 1 || idx === 3 });
      });
    }

    function build() {
      const mobile = w < 700;
      const count = mode === "hero"
        ? (mobile ? 4200 : 9800)
        : mode === "cinematic"
          ? (mobile ? 3600 : 8200)
          : mode === "pillars"
            ? (mobile ? 2400 : 5200)
            : (mobile ? 2200 : 4200);
      const strands = mode === "hero" ? 28 : mode === "cinematic" ? 26 : 18;
      const width = ribbonWidth();
      particles = [];
      for (let i = 0; i < count; i++) {
        const strand = ((i % strands) / (strands - 1) - 0.5) * 2;
        const gold = Math.abs(strand) < 0.1 || strand > 0.55 || Math.random() > 0.88;
        particles.push({
          t: Math.random(),
          strand: strand + (Math.random() - 0.5) * 0.08,
          gold: gold,
          r: gold ? Math.random() * 1.3 + 0.7 : Math.random() * 1.05 + 0.35,
          sp: 0.045 + Math.random() * 0.07,
          tw: Math.random() * Math.PI * 2,
          trail: Math.random() > 0.62
        });
      }
      nodes = [];
      if (mode === "cinematic" || mode === "pillars" || mode === "banner") {
        const nCount = mobile ? 54 : 110;
        for (let i = 0; i < nCount; i++) {
          nodes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 1.6 + 0.6,
            tw: Math.random() * Math.PI * 2,
            d: 0.4 + Math.random() * 0.8
          });
        }
      }
      outflow = [];
      if (mode === "cinematic") {
        const n = mobile ? 80 : 160;
        for (let i = 0; i < n; i++) {
          outflow.push({
            x: w * (0.28 + Math.random() * 0.44),
            y: h * (0.62 + Math.random() * 0.38),
            sp: 18 + Math.random() * 36,
            r: Math.random() * 1.2 + 0.4,
            gold: Math.random() > 0.78,
            drift: (Math.random() - 0.5) * 18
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
            const alpha = 0.28 * (1 - dist2 / 18000);
            ctx.strokeStyle = rgba(110, 200, 240, alpha);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
        const tw = reduce ? 0.8 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.1 + a.tw));
        ctx.fillStyle = rgba(190, 230, 255, 0.78 * tw);
        ctx.beginPath();
        ctx.arc(ax, ay, a.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(80, 190, 230, 0.12 * tw);
        ctx.beginPath();
        ctx.arc(ax, ay, a.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function strokeRibbon(width, color, alpha, blur) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = color.replace("ALPHA", String(alpha));
      ctx.lineWidth = width;
      if (blur) {
        ctx.shadowColor = color.replace("ALPHA", String(alpha * 1.4));
        ctx.shadowBlur = blur;
      }
      ctx.beginPath();
      for (let i = 0; i < lut.length; i++) {
        if (i === 0) ctx.moveTo(lut[i].x, lut[i].y);
        else ctx.lineTo(lut[i].x, lut[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawStrandCurves(elapsed, width) {
      const strands = mode === "hero" || mode === "cinematic" ? 22 : 14;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let s = 0; s < strands; s++) {
        const strand = (s / (strands - 1) - 0.5) * 2;
        const gold = Math.abs(strand) < 0.08;
        ctx.beginPath();
        for (let i = 0; i < lut.length; i++) {
          const p = lut[i];
          const wobble = reduce ? 0 : Math.sin(elapsed * 1.6 + i * 0.08 + s) * 1.1;
          const x = p.x + p.nx * (strand * width * 0.48 + wobble);
          const y = p.y + p.ny * (strand * width * 0.48 + wobble);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const tHint = s / strands;
        const rgb = gold ? [236, 196, 84] : ribbonRGB(0.25 + tHint * 0.55);
        ctx.strokeStyle = rgba(rgb[0], rgb[1], rgb[2], gold ? 0.28 : 0.08);
        ctx.lineWidth = gold ? 1.3 : 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawParticles(elapsed, width, mask) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const t = reduce ? p.t : (p.t + elapsed * p.sp) % 1;
        const pt = pathPoint(t);
        const wobble = reduce ? 0 : Math.sin(elapsed * 2.2 + p.tw) * 1.4;
        const x = pt.x + pt.nx * (p.strand * width * 0.5 + wobble);
        const y = pt.y + pt.ny * (p.strand * width * 0.5 + wobble);
        if (inMask(mask, x, y)) continue;
        const pulse = reduce ? 0.9 : 0.65 + 0.35 * Math.sin(elapsed * 3 + p.tw);
        const edge = t < 0.06 ? t / 0.06 : 1;
        const size = p.r * (p.gold ? 8.2 : 6.4) * pulse * edge;
        ctx.globalAlpha = p.gold ? 0.95 : 0.82;
        ctx.drawImage(spriteFor(t, p.gold), x - size / 2, y - size / 2, size, size);
        if (p.trail && !reduce) {
          const back = pathPoint(Math.max(0, t - 0.018));
          const bx = back.x + back.nx * p.strand * width * 0.5;
          const by = back.y + back.ny * p.strand * width * 0.5;
          ctx.globalAlpha = 0.28;
          ctx.strokeStyle = p.gold ? "rgba(242,206,96,0.7)" : "rgba(90,210,220,0.55)";
          ctx.lineWidth = p.gold ? 1.4 : 0.9;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawOrb(elapsed) {
      const head = pathPoint(1);
      const pulse = reduce ? 1 : 0.92 + 0.08 * Math.sin(elapsed * 2.4);
      const radius = (mode === "hero" ? (w < 700 ? 54 : 78) : mode === "cinematic" ? (w < 700 ? 58 : 86) : 48) * pulse;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const halo = ctx.createRadialGradient(head.x, head.y, 2, head.x, head.y, radius * 1.7);
      halo.addColorStop(0, "rgba(255, 236, 170, 0.95)");
      halo.addColorStop(0.18, "rgba(242, 196, 74, 0.55)");
      halo.addColorStop(0.45, "rgba(212, 167, 44, 0.18)");
      halo.addColorStop(1, "rgba(212, 167, 44, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius * 1.7, 0, Math.PI * 2);
      ctx.fill();

      const rays = mode === "cinematic" ? 16 : 12;
      for (let i = 0; i < rays; i++) {
        const ang = (Math.PI * 2 * i) / rays + (reduce ? 0 : elapsed * 0.08);
        const len = radius * (i % 2 === 0 ? 1.55 : 1.15);
        ctx.strokeStyle = "rgba(255, 220, 120, 0.18)";
        ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(head.x, head.y);
        ctx.lineTo(head.x + Math.cos(ang) * len, head.y + Math.sin(ang) * len);
        ctx.stroke();
      }

      const flare = ctx.createLinearGradient(head.x - radius * 2.2, head.y, head.x + radius * 2.2, head.y);
      flare.addColorStop(0, "rgba(255, 220, 120, 0)");
      flare.addColorStop(0.5, "rgba(255, 236, 180, 0.55)");
      flare.addColorStop(1, "rgba(255, 220, 120, 0)");
      ctx.fillStyle = flare;
      ctx.fillRect(head.x - radius * 2.2, head.y - 2.2, radius * 4.4, 4.4);

      ctx.fillStyle = "#FFF4C4";
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F0C14A";
      ctx.beginPath();
      ctx.arc(head.x, head.y, radius * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function streamPoint(stream, t) {
      const i = clamp(t, 0, 1) * (stream.pts.length - 1);
      const a = Math.floor(i);
      const b = Math.min(stream.pts.length - 1, a + 1);
      const f = i - a;
      return {
        x: lerp(stream.pts[a].x, stream.pts[b].x, f),
        y: lerp(stream.pts[a].y, stream.pts[b].y, f)
      };
    }

    function drawStreams(elapsed, mask) {
      if (!streams.length) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      streams.forEach(function (stream) {
        ctx.beginPath();
        stream.pts.forEach(function (p, i) {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.strokeStyle = stream.gold ? "rgba(212,167,44,0.1)" : "rgba(46,196,182,0.1)";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = stream.gold ? "rgba(242,206,96,0.42)" : "rgba(120,230,220,0.38)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        stream.bits.forEach(function (bit) {
          const t = reduce ? bit.t : (bit.t + elapsed * bit.sp) % 1;
          const p = streamPoint(stream, t);
          const n = streamPoint(stream, Math.min(1, t + 0.02));
          const dx = n.x - p.x;
          const dy = n.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          const x = p.x + (-dy / len) * bit.o;
          const y = p.y + (dx / len) * bit.o;
          if (inMask(mask, x, y)) return;
          const size = bit.r * 7.4;
          ctx.globalAlpha = 0.95;
          ctx.drawImage(bit.gold ? SPRITE_GOLD : SPRITE_TEAL, x - size / 2, y - size / 2, size, size);
        });

        const glow = ctx.createRadialGradient(stream.target.x, stream.target.y, 2, stream.target.x, stream.target.y, 34);
        glow.addColorStop(0, stream.gold ? "rgba(242,206,96,0.55)" : "rgba(80,230,220,0.5)");
        glow.addColorStop(1, "rgba(46,196,182,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(stream.target.x, stream.target.y, 34, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawOutflow(elapsed) {
      if (!outflow.length) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      outflow.forEach(function (p) {
        const y = reduce ? p.y : (p.y + elapsed * p.sp) % (h + 20);
        const x = p.x + Math.sin(elapsed + p.drift) * 8 + p.drift * 0.2;
        const size = p.r * 6;
        ctx.globalAlpha = 0.7;
        ctx.drawImage(p.gold ? SPRITE_GOLD : SPRITE_TEAL, x - size / 2, y - size / 2, size, size);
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
        const clipH = space ? space.getBoundingClientRect().height + 8 : h * 0.38;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, clipH);
        ctx.clip();
      }

      strokeRibbon(width * 1.7, "rgba(20,90,150,ALPHA)", 0.08, 24);
      strokeRibbon(width * 1.28, "rgba(15,139,141,ALPHA)", 0.14, 20);
      strokeRibbon(width * 0.7, "rgba(46,196,182,ALPHA)", 0.12, 12);
      drawStrandCurves(elapsed, width);
      strokeRibbon(width * 0.045, "rgba(236,196,84,ALPHA)", 0.42, 6);
      drawParticles(elapsed, width, mask);
      if (mode === "pillars") ctx.restore();
      drawStreams(elapsed, mask);
      drawOutflow(elapsed);
      drawOrb(elapsed);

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
