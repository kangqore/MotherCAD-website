// The "Why MotherCAD?" marking show. A laser beam marks each line of the box the way a fiber laser fills a logo:
// fast up-and-down strokes moving left to right. Each letter lands white-hot, turns blue and cools into the text
// colour; a few sparks and a thin wisp of smoke rise from the beam, and the beam lights the box around it.
// The text and the sparks shift a few pixels with the mouse, the sparks more as they fly towards the viewer.
// Styles are the .lz rules in globals.css. Nothing here runs when the visitor has asked for reduced motion.

export const motionOff = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const BLUE = "56,189,248"; // the blue of "CAD" in the hero
const SKY = "123,170,255"; // --color-brand-light
const TAB_MS = 1250; // a whole tab is marked in about this long
const MIN_SPEED = 1600; // px a second, so short tabs don't crawl
const MAX_SPEED = 6500;
const HOVER_SPEED = 2600; // a hovered line is marked again at this speed
const JUMP_MS = 14; // the beam jumps, laser off, between lines
const WHITE_MS = 50; // a letter stays white-hot this long,
const BLUE_MS = 170; // is fully blue at this age
const COOL_MS = 520; // and has cooled into the text colour at this age
const PAD = 14; // room around a line for its glow
const SHIFT = 4; // px the text moves with the mouse; sparks move up to 2.6 times as much

type Row = { top: number; bottom: number; left: number; right: number; bandTop: number; bandBottom: number; t0: number; t1: number };
type Line = {
  el: HTMLElement;
  li: HTMLElement | null;
  x: number; // the line's place in the text layer, which the mouse shifts as a whole
  y: number;
  w: number;
  rows: Row[];
  t0: number;
  t1: number;
  started: boolean;
  revealed: boolean;
  hot: boolean;
};
type Job = {
  lines: Line[];
  start: number;
  end: number;
  speed: number;
  reveal: boolean; // false: a hovered line, already showing, is only heated again
  halt: number; // the beam stopped here (a tab change); Infinity while it runs
  marked: boolean;
  onDone?: (lines: number, ms: number) => void;
};
type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number };
type Puff = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; seed: number };
type Beam = { x: number; y0: number; y1: number; left: number };

export type Laser = {
  mark(lines: HTMLElement[], o: { reveal: boolean; onDone?: (lines: number, ms: number) => void }): void;
  hover(line: HTMLElement): void;
  cancel(): void;
  point(nx: number, ny: number): void;
  destroy(): void;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const f1 = (n: number) => n.toFixed(1);

// A line's visual rows, measured against the line and the text layer, so the mouse shift cancels out.
function measure(el: HTMLElement, layer: HTMLElement): Line | null {
  const lr = layer.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(el);
  const rows: Row[] = [];
  for (const r of Array.from(range.getClientRects())) {
    if (r.width < 1 || r.height < 1) continue;
    const top = r.top - er.top;
    const bottom = r.bottom - er.top;
    const same = rows.find((q) => Math.abs(q.top + q.bottom - top - bottom) / 2 < Math.min(q.bottom - q.top, bottom - top) / 2);
    if (same) {
      same.top = Math.min(same.top, top);
      same.bottom = Math.max(same.bottom, bottom);
      same.left = Math.min(same.left, r.left - er.left);
      same.right = Math.max(same.right, r.right - er.left);
    } else rows.push({ top, bottom, left: r.left - er.left, right: r.right - er.left, bandTop: 0, bandBottom: 0, t0: 0, t1: 0 });
  }
  if (!rows.length) return null;
  rows.sort((a, b) => a.top - b.top);
  rows.forEach((r, k) => {
    r.bandTop = k ? (rows[k - 1].bottom + r.top) / 2 : -PAD;
    r.bandBottom = k < rows.length - 1 ? (r.bottom + rows[k + 1].top) / 2 : er.height + PAD;
  });
  return { el, li: el.closest("li"), x: er.left - lr.left, y: er.top - lr.top, w: er.width, rows, t0: 0, t1: 0, started: false, revealed: false, hot: false };
}

// When each row is marked: one after another at a steady speed, with a short jump between lines.
function plan(lines: Line[], speed: number) {
  let t = 0;
  for (const l of lines) {
    l.t0 = t;
    for (const r of l.rows) {
      r.t0 = t;
      t += ((r.right - r.left) / speed) * 1000;
      r.t1 = t;
    }
    l.t1 = t;
    t += JUMP_MS;
  }
  return lines[lines.length - 1].t1;
}

// The hot colours of a line: per row, a gradient that is white at the beam, blue just behind it and clear (the
// text colour) once the letters are COOL_MS old. It paints the line's copy (::after), clipped to the letters.
function heat(l: Line, e: number, upTo: number, speed: number) {
  const img: string[] = [];
  const size: string[] = [];
  const pos: string[] = [];
  for (const r of l.rows) {
    if (e < r.t0 || r.t0 > upTo || e - r.t1 > COOL_MS) continue;
    const d = r.left + ((e - r.t0) * speed) / 1000;
    const at = (ms: number) => f1(d - (ms * speed) / 1000) + "px";
    img.push(
      `linear-gradient(90deg,rgba(${BLUE},0) ${at(COOL_MS)},rgba(${BLUE},.95) ${at(BLUE_MS)},#fff ${at(WHITE_MS)},#fff ${f1(d)}px,transparent ${f1(d)}px)`,
    );
    size.push(`100% ${f1(r.bandBottom - r.bandTop)}px`);
    pos.push(`0 ${f1(r.bandTop)}px`);
  }
  if (!img.length) return cool(l);
  const s = l.el.style;
  s.setProperty("--hb", img.join(","));
  s.setProperty("--hs", size.join(","));
  s.setProperty("--hp", pos.join(","));
  if (!l.hot) {
    l.hot = true;
    l.el.classList.add("hot");
  }
}

function cool(l: Line) {
  if (!l.hot) return;
  l.hot = false;
  l.el.classList.remove("hot");
  for (const p of ["--hb", "--hs", "--hp"]) l.el.style.removeProperty(p);
}

// Shows a line up to the beam: the rows above in full, the current row up to the beam.
function clip(l: Line, e: number, speed: number) {
  if (l.revealed) return;
  if (e >= l.t1) {
    l.el.style.clipPath = "none";
    l.revealed = true;
    return;
  }
  const r = l.rows.find((q) => e < q.t1) ?? l.rows[l.rows.length - 1];
  const x = f1(r.left + (Math.max(0, e - r.t0) * speed) / 1000);
  const R = f1(l.w + PAD);
  l.el.style.clipPath =
    `polygon(-${PAD}px -${PAD}px,${R}px -${PAD}px,${R}px ${f1(r.bandTop)}px,${x}px ${f1(r.bandTop)}px,` +
    `${x}px ${f1(r.bandBottom)}px,-${PAD}px ${f1(r.bandBottom)}px)`;
}

export function createLaser(panel: HTMLElement, layer: HTMLElement, canvas: HTMLCanvasElement): Laser {
  const ctx = canvas.getContext("2d");
  let W = 0;
  let H = 0;
  let dpr = 1;
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = panel.clientWidth;
    H = panel.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  size();

  // A soft puff of smoke, drawn once and stamped.
  const puffImg = document.createElement("canvas");
  puffImg.width = puffImg.height = 64;
  const pc = puffImg.getContext("2d");
  if (pc) {
    const g = pc.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(205,218,235,1)");
    g.addColorStop(0.35, "rgba(205,218,235,.55)");
    g.addColorStop(0.7, "rgba(205,218,235,.15)");
    g.addColorStop(1, "rgba(205,218,235,0)");
    pc.fillStyle = g;
    pc.fillRect(0, 0, 64, 64);
  }

  let jobs: Job[] = [];
  let sparks: Spark[] = [];
  let puffs: Puff[] = [];
  let sparkDebt = 0;
  let lastBeam: Beam | null = null;
  const aim = { x: 0, y: 0 };
  const cur = { x: 0, y: 0 };
  let hoverEl: HTMLElement | null = null;
  let hoverAt = 0;
  let onScreen = true;
  let raf = 0;
  let last = 0;

  const step = (now: number, dt: number): boolean => {
    // The mouse: the text layer eases towards its spot, and rests on whole pixels so the text stays sharp.
    const k = Math.min(1, dt * 7);
    cur.x += (aim.x - cur.x) * k;
    cur.y += (aim.y - cur.y) * k;
    const settled = Math.abs(aim.x - cur.x) < 0.003 && Math.abs(aim.y - cur.y) < 0.003;
    if (settled) {
      cur.x = aim.x;
      cur.y = aim.y;
    }
    const sx = settled ? Math.round(cur.x * SHIFT) : cur.x * SHIFT;
    const sy = settled ? Math.round(cur.y * SHIFT) : cur.y * SHIFT;
    layer.style.transform = sx || sy ? `translate(${sx.toFixed(2)}px,${sy.toFixed(2)}px)` : "";

    let beam: Beam | null = null;
    for (const j of jobs) {
      const e = now - j.start;
      const upTo = Math.min(e, j.halt);
      for (const l of j.lines) {
        if (upTo >= l.t0) {
          if (!l.started) {
            l.started = true;
            l.li?.classList.add("lz-go");
          }
          if (j.reveal) clip(l, upTo, j.speed);
        }
        heat(l, e, j.halt, j.speed);
        if (!beam && e === upTo && e >= l.t0 && e < l.t1) {
          const r = l.rows.find((q) => e >= q.t0 && e < q.t1);
          if (r) beam = { x: l.x + r.left + ((e - r.t0) * j.speed) / 1000, y0: l.y + r.top, y1: l.y + r.bottom, left: l.x + r.left };
        }
      }
      if (!j.marked && j.halt === Infinity && e >= j.end) {
        j.marked = true;
        if (j.reveal) {
          for (const l of j.lines) l.el.style.clipPath = "";
          panel.classList.remove("lz-anim");
        }
        j.onDone?.(j.lines.length, j.end);
      }
    }
    jobs = jobs.filter((j) => {
      const over = now - j.start > Math.min(j.end, j.halt) + COOL_MS;
      if (over) j.lines.forEach(cool);
      return !over;
    });

    if (beam) {
      sparkDebt += dt * 75;
      for (; sparkDebt >= 1; sparkDebt--) {
        if (sparks.length > 140) continue;
        sparks.push({
          x: beam.x,
          y: rand(beam.y0, beam.y1),
          z: 0,
          vx: rand(-90, 170),
          vy: rand(-320, -70),
          vz: rand(0.3, 1.5),
          age: 0,
          life: rand(0.28, 0.65),
        });
      }
      // Fume: a few faint puffs along the stretch of row the beam just crossed. Each rises at its own pace, curls
      // and draws out upwards, so together they make thin wisps that thin away.
      const from = lastBeam && lastBeam.y0 === beam.y0 && lastBeam.x < beam.x ? lastBeam.x : beam.x;
      for (let n = Math.min(4, Math.ceil((beam.x - from) / 30) || 1); n > 0 && puffs.length < 260; n--)
        puffs.push({
          x: rand(from, beam.x),
          y: beam.y0 + 4,
          vx: rand(-5, 5),
          vy: rand(-46, -20),
          r: rand(6, 11),
          age: 0,
          life: rand(0.9, 1.5),
          seed: rand(0, 6),
        });
    }
    lastBeam = beam;
    for (const s of sparks) {
      s.age += dt;
      s.vy += 900 * dt; // they fall back as they cool
      s.vx *= 1 - 0.6 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
    }
    sparks = sparks.filter((s) => s.age < s.life);
    for (const p of puffs) {
      p.age += dt;
      p.vx += Math.sin(p.age * 2.6 + p.seed) * 16 * dt; // a slow curl as it rises
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 16 * dt;
    }
    puffs = puffs.filter((p) => p.age < p.life);

    draw(beam, sx, sy);
    return jobs.length > 0 || sparks.length > 0 || puffs.length > 0 || !settled;
  };

  const draw = (beam: Beam | null, sx: number, sy: number) => {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // Text-layer points to the canvas, nearer ones (z) shifted more by the mouse and pushed out by perspective.
    const ox = layer.offsetLeft;
    const oy = layer.offsetTop;
    const X = (x: number, z = 0) => W / 2 + (ox + x + sx * (1 + z * 1.6) - W / 2) * (1 + z * 0.06);
    const Y = (y: number, z = 0) => H / 2 + (oy + y + sy * (1 + z * 1.6) - H / 2) * (1 + z * 0.06);

    ctx.globalCompositeOperation = "source-over";
    for (const p of puffs) {
      const tall = p.r * (2 + p.age * 1.2);
      ctx.globalAlpha = 0.035 * Math.sin((Math.PI * p.age) / p.life);
      ctx.drawImage(puffImg, X(p.x) - p.r, Y(p.y) - tall / 2, p.r * 2, tall);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";

    if (beam) {
      const bx = X(beam.x);
      const y0 = Y(beam.y0);
      const y1 = Y(beam.y1);
      const cy = (y0 + y1) / 2;
      // The light the beam throws on the box.
      const light = ctx.createRadialGradient(bx, cy, 0, bx, cy, 210);
      light.addColorStop(0, `rgba(${BLUE},.13)`);
      light.addColorStop(1, `rgba(${BLUE},0)`);
      ctx.fillStyle = light;
      ctx.fillRect(bx - 210, cy - 210, 420, 420);
      // The hatch just filled: up-and-down strokes fading behind the beam.
      const tail = Math.max(X(beam.left), bx - 150);
      if (bx - tail > 2) {
        ctx.beginPath();
        let up = true;
        for (let x = bx; x >= tail; x -= 2.6, up = !up) ctx.lineTo(x, up ? y0 : y1);
        const glow = ctx.createLinearGradient(tail, 0, bx, 0);
        glow.addColorStop(0, `rgba(${BLUE},0)`);
        glow.addColorStop(1, `rgba(${BLUE},.5)`);
        ctx.strokeStyle = glow;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        const core = ctx.createLinearGradient(tail, 0, bx, 0);
        core.addColorStop(0, "rgba(255,255,255,0)");
        core.addColorStop(1, "rgba(255,255,255,.75)");
        ctx.strokeStyle = core;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      // The beam: a white-hot spot drawn out into a short line by its strokes, a soft halo and a faint flare.
      const halo = ctx.createRadialGradient(bx, cy, 0, bx, cy, 28);
      halo.addColorStop(0, "rgba(255,255,255,.9)");
      halo.addColorStop(0.25, `rgba(${BLUE},.45)`);
      halo.addColorStop(1, `rgba(${BLUE},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(bx - 28, cy - 28, 56, 56);
      ctx.strokeStyle = "rgba(255,255,255,.95)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx, y0 - 2);
      ctx.lineTo(bx, y1 + 2);
      ctx.stroke();
      const flare = ctx.createLinearGradient(bx - 130, 0, bx + 130, 0);
      flare.addColorStop(0, `rgba(${BLUE},0)`);
      flare.addColorStop(0.5, `rgba(${BLUE},.3)`);
      flare.addColorStop(1, `rgba(${BLUE},0)`);
      ctx.fillStyle = flare;
      ctx.fillRect(bx - 130, cy - 0.6, 260, 1.2);
    }

    // Sparks, drawn as short streaks along their flight (motion blur), white when young, blue as they cool.
    ctx.lineCap = "round";
    for (const s of sparks) {
      const f = 1 - s.age / s.life;
      const x = X(s.x, s.z);
      const y = Y(s.y, s.z);
      const k = 0.016 * (1 + s.z * 0.06);
      ctx.strokeStyle = `rgba(${s.age < 0.12 ? "255,255,255" : SKY},${(f * f * (0.55 + 0.45 * Math.min(1, s.z))).toFixed(3)})`;
      ctx.lineWidth = 0.7 + s.z * 1.1;
      ctx.beginPath();
      ctx.moveTo(x - s.vx * k, y - s.vy * k);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const frame = (now: number) => {
    raf = 0;
    if (!onScreen || document.hidden) {
      last = 0;
      return;
    }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (step(now, dt)) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  const wake = () => {
    if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const ro = new ResizeObserver(() => {
    size();
    wake();
  });
  ro.observe(panel);
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    wake();
  });
  io.observe(panel);
  document.addEventListener("visibilitychange", wake);

  const start = (els: HTMLElement[], reveal: boolean, onDone?: (lines: number, ms: number) => void) => {
    const lines = els.map((el) => measure(el, layer)).filter((l): l is Line => !!l);
    if (reveal)
      for (const l of lines) {
        l.el.style.clipPath = "";
        l.li?.classList.remove("lz-go");
      }
    if (!lines.length) {
      if (reveal) panel.classList.remove("lz-anim");
      return;
    }
    const total = lines.reduce((sum, l) => sum + l.rows.reduce((a, r) => a + r.right - r.left, 0), 0);
    const speed = reveal ? Math.min(MAX_SPEED, Math.max(MIN_SPEED, (total / TAB_MS) * 1000)) : HOVER_SPEED;
    jobs.push({ lines, start: performance.now(), end: plan(lines, speed), speed, reveal, halt: Infinity, marked: false, onDone });
    wake();
  };

  return {
    mark(els, o) {
      // A new tab: what was being marked stops where it is (it is fading out), and the new lines wait hidden.
      const now = performance.now();
      for (const j of jobs) if (!j.marked) j.halt = Math.min(j.halt, now - j.start);
      if (o.reveal) panel.classList.add("lz-anim");
      start(els, o.reveal, o.onDone);
    },
    hover(el) {
      const now = performance.now();
      if (jobs.some((j) => !j.marked || j.lines.some((l) => l.el === el))) return;
      if (el === hoverEl && now - hoverAt < 1500) return;
      hoverEl = el;
      hoverAt = now;
      start([el], false);
    },
    cancel() {
      const now = performance.now();
      for (const j of jobs) if (!j.marked) j.halt = Math.min(j.halt, now - j.start);
      wake();
    },
    point(nx, ny) {
      aim.x = Math.max(-1, Math.min(1, nx));
      aim.y = Math.max(-1, Math.min(1, ny));
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      for (const j of jobs) j.lines.forEach(cool);
      jobs = [];
      layer.style.transform = "";
    },
  };
}
