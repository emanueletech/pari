// The coin mascot, animated like Carica Qui's: it floats and blinks, turns in 3D (drag it, it spins
// on and settles back facing you), hops on a tap and leans as the phone tilts. Here it is a real
// coin: a front with the face, a reeded edge made of stacked discs, and a back with the "=" of the logo.
import { tg } from "./tg";

const VIEW = 'viewBox="100 100 440 440" aria-hidden="true"';

const FRONT = `<svg class="m-front" ${VIEW}>
  <circle cx="320" cy="320" r="214" fill="#F7B733"/>
  <circle cx="320" cy="320" r="182" fill="#FFCB4F"/>
  <circle cx="320" cy="320" r="182" fill="none" stroke="#E69B12" stroke-width="10" stroke-dasharray="2 22" stroke-linecap="round"/>
  <path d="M190 250 A150 150 0 0 1 300 170" fill="none" stroke="#FFE7A3" stroke-width="18" stroke-linecap="round"/>
  <ellipse cx="214" cy="346" rx="28" ry="17" fill="#F28C6B" opacity="0.7"/>
  <ellipse cx="426" cy="346" rx="28" ry="17" fill="#F28C6B" opacity="0.7"/>
  <g class="m-eyes">
    <ellipse cx="262" cy="286" rx="20" ry="27" fill="#3A2A12"/>
    <ellipse cx="378" cy="286" rx="20" ry="27" fill="#3A2A12"/>
    <circle cx="269" cy="275" r="7" fill="#fff"/>
    <circle cx="385" cy="275" r="7" fill="#fff"/>
  </g>
  <path d="M266 346 Q320 346 374 346 Q368 408 320 408 Q272 408 266 346 Z" fill="#3A2A12"/>
  <path d="M292 392 Q320 376 348 392 Q340 406 320 406 Q300 406 292 392 Z" fill="#F0705A"/>
</svg>`;

/** The back: the "=" of the logo, embossed. */
const BACK = `<svg class="m-back" ${VIEW}>
  <circle cx="320" cy="320" r="214" fill="#F2AE2A"/>
  <circle cx="320" cy="320" r="182" fill="#FFC444"/>
  <circle cx="320" cy="320" r="182" fill="none" stroke="#E69B12" stroke-width="10" stroke-dasharray="2 22" stroke-linecap="round"/>
  <rect x="222" y="262" width="196" height="40" rx="20" fill="#E69B12"/>
  <rect x="222" y="338" width="196" height="40" rx="20" fill="#E69B12"/>
  <rect x="222" y="256" width="196" height="40" rx="20" fill="#FFE7A3"/>
  <rect x="222" y="332" width="196" height="40" rx="20" fill="#FFE7A3"/>
</svg>`;

const LAYERS = 10;
const STEP = 1.3; // px between the discs of the edge
/** Discs stacked between front and back: seen edge-on they make the coin's reeded rim. */
const EDGE = Array.from(
  { length: LAYERS },
  (_, i) =>
    `<svg class="m-depth" style="transform:translateZ(${(-(i + 1) * STEP).toFixed(1)}px)" ${VIEW}><circle cx="320" cy="320" r="213" fill="${i % 2 ? "#D08A12" : "#E09A1E"}"/></svg>`,
).join("");

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));

/** Tilt of the phone, shared by every mascot on screen: [turn, lean] in degrees. */
const tilt: [number, number] = [0, 0];
let watching = 0;
let listening = false;
let base: [number, number] | null = null;

/** Follows the phone's tilt while at least one mascot is on screen (DeviceOrientation, Bot API 8.0). */
function watchTilt(on: boolean) {
  const sensor = tg?.DeviceOrientation;
  if (!tg || !sensor || !tg.isVersionAtLeast("8.0") || still) return;
  if (!listening) {
    listening = true;
    // It answers to movements of the phone, not to how it is held: the way it's held is followed
    // slowly, so a still phone brings it back facing you. Big jumps (the sideways angle flips when
    // the phone is upright) are ignored.
    tg.onEvent("deviceOrientationChanged", () => {
      const deg = 180 / Math.PI;
      const now: [number, number] = [sensor.gamma * deg, sensor.beta * deg];
      if (!base || Math.abs(now[0] - base[0]) > 60 || Math.abs(now[1] - base[1]) > 60) base = now;
      base = [base[0] + (now[0] - base[0]) * 0.04, base[1] + (now[1] - base[1]) * 0.04];
      const dz = (d: number) => (Math.abs(d) < 1.5 ? 0 : d); // a hand is never perfectly still
      tilt[0] = clamp(-dz(now[0] - base[0]) * 0.8, 25);
      tilt[1] = clamp(dz(now[1] - base[1]) * 0.6, 15);
    });
  }
  watching += on ? 1 : -1;
  if (on && watching === 1) sensor.start({ refresh_rate: 40 });
  if (!on && watching === 0) sensor.stop();
}

/** Mounts the coin into `box` and returns a function that stops it. */
export function mountMascot(box: HTMLElement): () => void {
  box.classList.add("mascot3d");
  const jump = document.createElement("div");
  jump.className = "m-hop";
  const spin = document.createElement("div");
  spin.className = "m-spin";
  spin.innerHTML = FRONT + EDGE + BACK;
  jump.append(spin);
  box.replaceChildren(jump);
  const back = spin.querySelector<SVGElement>(".m-back")!;
  back.style.transform = `translateZ(${(-(LAYERS + 1) * STEP).toFixed(1)}px) rotateY(180deg)`;

  let ry = 0; // turn, degrees
  let rx = 0; // lean forward/back
  let v = 0; // turn speed, degrees per frame
  let drag: { x: number; startX: number; startY: number; moved: boolean } | null = null;
  let turns = 0;
  let alive = true;

  const hop = () => {
    jump.classList.remove("hop");
    void jump.offsetWidth; // restart the animation
    jump.classList.add("hop");
  };

  spin.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, startX: e.clientX, startY: e.clientY, moved: false };
    spin.setPointerCapture(e.pointerId);
    v = 0;
  });
  spin.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    ry += dx * 0.8;
    v = dx * 0.8;
    rx = clamp((drag.startY - e.clientY) * 0.3, 25);
    drag.x = e.clientX;
    if (Math.abs(e.clientX - drag.startX) > 6 || Math.abs(e.clientY - drag.startY) > 6) drag.moved = true;
  });
  const release = () => {
    if (drag && !drag.moved) {
      v = 13; // a tap: about one turn, like a flipped coin
      hop();
      tg?.HapticFeedback?.notificationOccurred("success");
    }
    drag = null;
  };
  spin.addEventListener("pointerup", release);
  spin.addEventListener("pointercancel", release);
  // After a payment: two turns and a hop.
  box.addEventListener("celebrate", () => {
    v = 25;
    hop();
  });

  let visible = false;
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting !== visible) watchTilt(e.isIntersecting);
    visible = e.isIntersecting;
  });
  io.observe(box);

  let last = performance.now();
  const frame = (now: number) => {
    if (!alive) return;
    // Speeds are per 60 Hz frame; dt keeps them the same at 30 or 120 Hz.
    const dt = Math.min(3, (now - last) / 16.67);
    last = now;
    requestAnimationFrame(frame);
    if (!visible) return;
    if (!drag) {
      const [ty, tx] = tilt;
      if (Math.abs(v) > 2.5 && !still) {
        ry += v * dt;
        v *= 0.965 ** dt; // spins on by inertia
      } else {
        // Springs back to the nearest full turn, leaning with the phone.
        const target = Math.round((ry - ty) / 360) * 360 + ty;
        v = (v + (target - ry) * 0.07 * dt) * 0.8 ** dt;
        ry += v * dt;
      }
      rx += (tx - rx) * (1 - 0.88 ** dt);
    }
    const n = Math.round(ry / 360);
    if (n !== turns) {
      turns = n;
      tg?.HapticFeedback?.impactOccurred("light");
    }
    spin.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  };
  requestAnimationFrame(frame);

  return () => {
    alive = false;
    io.disconnect();
    if (visible) watchTilt(false);
  };
}

/** Sparkles drifting up and twinkling, drawn while the canvas is on screen. Returns a stop function. */
export function sparkles(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d")!;
  let w = 0;
  let h = 0;
  let alive = true;
  let dots: { x: number; y: number; r: number; v: number; p: number; c: string }[] = [];
  const colors = ["255,255,255", "61,214,163", "255,203,79"];
  const resize = () => {
    const dpr = Math.min(devicePixelRatio, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = Array.from({ length: Math.round((w * h) / 2600) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.6 + Math.random() * 1.6,
      v: 0.05 + Math.random() * 0.25,
      p: Math.random() * Math.PI * 2,
      c: colors[Math.random() < 0.6 ? 0 : Math.random() < 0.5 ? 1 : 2],
    }));
  };
  let visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(canvas);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const frame = (t: number) => {
    if (!alive) return;
    if (visible && w) {
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        if (!still) {
          d.y -= d.v;
          if (d.y < -4) d.y = h + 4;
        }
        const a = 0.25 + 0.75 * Math.abs(Math.sin(d.p + t / 900));
        ctx.fillStyle = `rgba(${d.c},${a})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!still) requestAnimationFrame(frame);
  };
  resize();
  requestAnimationFrame(frame);
  return () => {
    alive = false;
    io.disconnect();
    ro.disconnect();
  };
}
