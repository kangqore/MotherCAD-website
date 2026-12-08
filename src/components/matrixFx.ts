// The "Why MotherCAD?" effects: matrix glyphs that are typed into words, a green digital rain behind the box,
// a scan beam, and a glitch on the title. Styles are the .mx-* rules in globals.css. Everything here is only
// started when the visitor has not asked for reduced motion.

const GLYPHS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜｦﾝ0123456789";
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
const glyphs = (s: HTMLElement) => Array.from({ length: Number(s.dataset.n || 1) }, glyph).join("");
const HEAD_MS = 800; // the last letters' white-hot flash, let to finish before the classes come off

export const motionOff = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Typing = {
  scanMs: number; // glyphs alone, before typing starts
  charsPerMs: number; // typing speed of each line
  staggerMs: number; // each line starts this much after the one before
  onScanEnd?: () => void;
  onTyped?: () => void; // the last letter is in
  onDone?: () => void; // its flash is over too
};

// Every letter under root (.mx-line > .mx spans) shows as a flickering glyph, then each line is typed left to
// right into its words, each new letter flashing white-hot green. Returns a function that stops it.
export function runMatrix(root: HTMLElement, o: Typing): () => void {
  const lines = Array.from(root.querySelectorAll<HTMLElement>(".mx-line"), (l) => Array.from(l.querySelectorAll<HTMLElement>(".mx")));
  const all = lines.flat();
  for (const s of all) {
    s.classList.remove("on");
    s.dataset.g = glyphs(s);
  }
  // Typing goes by letters: a whole Hindi word takes as long as its letters would.
  const ends = lines.map((spans) => {
    let sum = 0;
    return spans.map((s) => (sum += Array.from(s.textContent ?? "").length));
  });
  root.querySelectorAll("li.mx-go").forEach((li) => li.classList.remove("mx-go"));
  root.classList.add("mx-anim");
  const typed = lines.map(() => 0);
  let start = 0;
  let flicked = 0;
  let scanned = false;
  let timer = 0;
  let raf = requestAnimationFrame(function tick(now) {
    if (!start) {
      start = now;
      root.classList.add("mx-scan"); // a frame later, so the glyphs fade in
    }
    const t = now - start;
    if (!scanned && t >= o.scanMs) {
      scanned = true;
      o.onScanEnd?.();
    }
    let busy = false;
    lines.forEach((spans, i) => {
      const letters = (t - o.scanMs - i * o.staggerMs) * o.charsPerMs;
      let n = typed[i];
      while (n < spans.length && ends[i][n] <= letters) n++;
      if (n > 0 && typed[i] === 0) spans[0].closest("li")?.classList.add("mx-go");
      for (let k = typed[i]; k < n; k++) spans[k].classList.add("on");
      typed[i] = Math.max(typed[i], n);
      if (n < spans.length) busy = true;
    });
    if (now - flicked > 60) {
      flicked = now;
      for (const s of all) if (!s.classList.contains("on") && Math.random() < 0.35) s.dataset.g = glyphs(s);
    }
    if (busy) raf = requestAnimationFrame(tick);
    else {
      o.onTyped?.();
      timer = window.setTimeout(() => {
        root.classList.remove("mx-anim", "mx-scan");
        o.onDone?.();
      }, HEAD_MS);
    }
  });
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
  };
}

// The box's show for one tab: the frame and the active tab glow green, a scan beam sweeps down while the
// glyphs flicker (the rain surges behind them), then the lines are typed. Returns a function that stops it.
export function playBox(box: HTMLElement, panel: HTMLElement, fx: HTMLElement | null, scanMs: number): () => void {
  box.classList.add("mx-hot");
  let beam: HTMLDivElement | null = null;
  if (fx) {
    beam = document.createElement("div");
    beam.className = "mx-beam";
    beam.style.animationDuration = `${scanMs}ms`;
    beam.addEventListener("animationend", () => beam?.remove());
    fx.appendChild(beam);
  }
  const stop = runMatrix(panel, {
    scanMs,
    charsPerMs: 0.1,
    staggerMs: 110,
    onScanEnd: () => box.classList.remove("mx-hot"),
  });
  return () => {
    stop();
    box.classList.remove("mx-hot");
    beam?.remove();
  };
}

// The title: decoded from glyphs with red/cyan glitch bursts, then a green afterglow. onDone lets the caller
// put the plain title back (so its letters kern as one word again).
export function playTitle(title: HTMLElement, onDone: () => void): () => void {
  title.classList.remove("mx-afterglow");
  title.classList.add("mx-glitch");
  const stop = runMatrix(title, {
    scanMs: 650,
    charsPerMs: 0.03,
    staggerMs: 0,
    onTyped: () => {
      title.classList.remove("mx-glitch");
      title.classList.add("mx-afterglow");
    },
    onDone,
  });
  return () => {
    stop();
    title.classList.remove("mx-glitch");
  };
}

// Green digital rain on a canvas: columns of glyphs falling, a white-hot head and a fading trail. It runs about
// 30 frames a second only while the canvas is on screen and the page is visible, and falls faster while the box
// has .mx-hot. Returns a function that stops it.
export function startRain(canvas: HTMLCanvasElement, box: HTMLElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const SIZE = 15;
  let w = 0;
  let h = 0;
  let drops: { row: number; speed: number; last: number }[] = [];
  const size = () => {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0e0e10";
    ctx.fillRect(0, 0, w, h);
    const n = Math.ceil(w / SIZE);
    drops = Array.from(
      { length: n },
      (_, i) =>
        drops[i] ?? {
          row: -Math.random() * (h / SIZE) * 1.5,
          speed: 0.35 + Math.random() * 0.55,
          last: -1,
        },
    );
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);

  let raf = 0;
  let prev = 0;
  let onScreen = false;
  const frame = (now: number) => {
    raf = 0;
    if (!onScreen || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (now - prev < 33) return;
    prev = now;
    const surge = box.classList.contains("mx-hot") ? 2.2 : 1;
    ctx.fillStyle = "rgba(14,14,16,0.11)"; // the trails fade into the box's own colour
    ctx.fillRect(0, 0, w, h);
    ctx.font = `${SIZE}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = "center";
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.row += d.speed * surge;
      const r = Math.floor(d.row);
      if (r !== d.last) {
        const x = i * SIZE + SIZE / 2;
        if (d.last >= 0) {
          ctx.fillStyle = "#00ff41"; // the old head cools to green
          ctx.fillText(glyph(), x, (d.last + 1) * SIZE);
        }
        ctx.fillStyle = "#eafff0"; // the new head is white-hot
        ctx.fillText(glyph(), x, (r + 1) * SIZE);
        d.last = r;
      }
      if (d.row * SIZE > h && Math.random() > 0.97) {
        d.row = -Math.random() * 12;
        d.last = -1;
        d.speed = 0.35 + Math.random() * 0.55;
      }
    }
  };
  const wake = () => {
    if (onScreen && !document.hidden && !raf) raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    wake();
  });
  io.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  return () => {
    cancelAnimationFrame(raf);
    raf = 0;
    onScreen = false;
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", wake);
  };
}
