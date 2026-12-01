/**
 * The Dragon Forge dragon: an original top-down silhouette that glides through the intro sky as a soft shadow
 * cast through the clouds. It sits just above the smoke (the WebGL clouds are nearly opaque, so anything behind
 * them is invisible) and multiplies into it like a shadow; its opacity drifts as if clouds pass over it, and the
 * dust and embers (2D canvas) still drift over it. Parts are SVG path data (body, neck + head, inner and outer wings, a procedural tail)
 * so the same pose renders to the intro's small canvas sprite AND to a static SVG for the pre-paint cover.
 *
 * Local units: the dragon faces up (−y), shoulders at the origin, wingspan ≈ 218, head tip y −88, tail tip ≈ +190.
 * The sprite box is 300 × 300 units centred on (0, 50).
 * No DOM or canvas access at import time: layout.tsx (server) imports `dragonCoverCss` from here.
 */

export const BOX = 300;
export const BOX_CY = 50;
const SPAN = 218;
/** Overall shadow opacity, and the wingspan as a fraction of the screen width (phones / wider screens). */
export const DRAGON_OPACITY = 0.55;
export const spanFrac = (w: number) => (w < 640 ? 0.78 : 0.65);
/** Sprite box size in CSS px for a viewport width. */
export const boxPx = (w: number) => (w * spanFrac(w) * BOX) / SPAN;
/** Clouds drifting over it: the shadow thins and thickens slowly (two incommensurate waves). */
const clouds = (t: number) => 0.82 + 0.11 * Math.sin(t * 0.9 + 1.3) + 0.07 * Math.sin(t * 2.3);
/** Flap period (s): one slow, heavy beat. */
const FLAP = 1.2;

const BODY =
  "M0,-28 C10,-28 13,-14 12,0 C11,18 8,32 5,46 L-5,46 C-8,32 -11,18 -12,0 C-13,-14 -10,-28 0,-28 Z" +
  // hind legs tucked against the hips
  " M8,28 L18,38 L15,43 L6,36 Z M-8,28 L-18,38 L-15,43 L-6,36 Z";
/** Neck and head, pivoting at the base of the neck (0, −22). */
const NECK_HEAD =
  "M-6,-20 C-5,-38 -4,-50 -4,-60 C-8,-62 -9,-68 -7,-74 L-3,-84 L0,-89 L3,-84 L7,-74 C9,-68 8,-62 4,-60 C4,-50 5,-38 6,-20 Z" +
  // swept-back horns
  " M-5,-66 L-14,-56 L-4,-62 Z M5,-66 L14,-56 L4,-62 Z";
/** Right inner wing (arm membrane), origin at the shoulder; the wrist is at (45, −14). */
const WING_IN = "M0,-5 C15,-12 30,-17 45,-17 L47,-9 C39,6 40,18 40,30 Q22,24 0,40 Z";
const WRIST: [number, number] = [45, -14];
/** Right outer wing (the fingers and their scalloped membrane), origin at the wrist. */
const WING_OUT = "M0,-3 C18,-7 38,-3 56,8 Q41,13 39,28 Q29,26 21,43 Q9,36 -12,46 L-12,0 Z";
const SHOULDER: [number, number] = [9, -14];
const NECK_PIVOT: [number, number] = [0, -22];

export type Pose = { sweep: number; inner: number; outer: number; bend: number; neck: number; tail: string };

/**
 * Pose at time t (s). `turn` (−1…1) leans the neck into a turn and curls the tail away from it.
 * Top-down, a flap reads as the wings foreshortening: the inner wing as cos(elevation), the tip lagging behind.
 */
export function pose(t: number, turn = 0, flap = FLAP): Pose {
  const f = (2 * Math.PI * t) / flap;
  const a = 0.75 * Math.sin(f);
  const aTip = a + 0.55 * Math.sin(f - 0.9);
  return {
    sweep: 0.09 * Math.sin(f + 0.6),
    inner: Math.max(0.35, Math.cos(a)),
    outer: Math.max(0.2, Math.cos(aTip)),
    bend: 0.16 * Math.sin(f - 0.9),
    neck: 0.45 * turn + 0.05 * Math.sin(t * 0.9),
    tail: tailPath(t, turn),
  };
}

/** The tail: a tapering ribbon along a spine that carries a travelling S-wave, ending in a spade. */
function tailPath(t: number, turn: number) {
  const N = 12, L = 11, w = (2 * Math.PI * t) / 2.6;
  let x = 0, y = 42, dir = Math.PI / 2;
  const left: string[] = [], right: string[] = [];
  for (let i = 0; i <= N; i++) {
    const half = 6.5 * (1 - i / N) + 0.7;
    const nx = -Math.sin(dir), ny = Math.cos(dir);
    left.push(`${(x + nx * half).toFixed(1)},${(y + ny * half).toFixed(1)}`);
    right.push(`${(x - nx * half).toFixed(1)},${(y - ny * half).toFixed(1)}`);
    if (i === N) break;
    dir += 0.13 * Math.sin(w - i * 0.62) - turn * 0.035;
    x += Math.cos(dir) * L;
    y += Math.sin(dir) * L;
  }
  const cx = Math.cos(dir), cy = Math.sin(dir), nx = -cy, ny = cx;
  const p = (a: number, b: number) => `${(x + cx * a + nx * b).toFixed(1)},${(y + cy * a + ny * b).toFixed(1)}`;
  const spade = `${p(2, 7)} ${p(14, 0)} ${p(2, -7)}`;
  return `M${left.join(" L")} L${spade} L${right.reverse().join(" L")} Z`;
}

// ------------------------------------------------------------------ canvas
let P: { body: Path2D; neck: Path2D; wIn: Path2D; wOut: Path2D } | null = null;
const SHADOW = "#140b2e";
const RIM = "rgba(232,50,62,.6)";

/** Draws the dragon in local units (caller sets the transform). `ghost` draws a flat copy without the rim. */
export function drawDragon(ctx: CanvasRenderingContext2D, p: Pose, ghost = false) {
  P ??= { body: new Path2D(BODY), neck: new Path2D(NECK_HEAD), wIn: new Path2D(WING_IN), wOut: new Path2D(WING_OUT) };
  const wings = (pass: "rim" | "fill") => {
    for (const side of [1, -1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(SHOULDER[0], SHOULDER[1]);
      ctx.rotate(p.sweep);
      ctx.save();
      ctx.scale(p.inner, 1);
      if (pass === "rim") ctx.stroke(P!.wIn);
      else ctx.fill(P!.wIn);
      ctx.restore();
      ctx.translate(WRIST[0] * p.inner, WRIST[1]);
      ctx.rotate(p.bend);
      ctx.scale(p.outer, 1);
      if (pass === "rim") ctx.stroke(P!.wOut);
      else ctx.fill(P!.wOut);
      ctx.restore();
    }
  };
  if (!ghost) {
    // a faint red rim on the wing edges: stroked under the fill, so only the outer half shows
    ctx.strokeStyle = RIM;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    wings("rim");
  }
  ctx.fillStyle = SHADOW;
  wings("fill");
  ctx.fill(P.body);
  ctx.fill(new Path2D(p.tail));
  ctx.save();
  ctx.translate(NECK_PIVOT[0], NECK_PIVOT[1]);
  ctx.rotate(p.neck);
  ctx.translate(-NECK_PIVOT[0], -NECK_PIVOT[1]);
  ctx.fill(P.neck);
  ctx.restore();
}

// ------------------------------------------------------------------ flight paths
/**
 * Passes as cubic Béziers in screen terms: 0…1 is across the screen; below 0 / above 1 is beyond that edge,
 * measured in sprite boxes (so "off screen" really is off screen, whatever the aspect ratio).
 * Pass 0 starts from the resting pose the cover shows (lower left); the rest enter from different sides.
 */
type Pt = [number, number];
export const REST: Pt = [0.14, 0.62];
/** Reduced motion: a smaller, fainter still in the lower-left corner (globals.css mirrors these). */
export const STILL = { at: [0.11, 0.7] as Pt, scale: 0.62, fade: 0.6 };
export const PASSES: [Pt, Pt, Pt, Pt][] = [
  [REST, [0.45, 0.62], [0.85, 0.42], [1.6, -0.15]],
  [[1.6, 0.35], [1.0, 0.04], [0.2, 0.06], [-0.6, 0.45]],
  [[-0.6, 1.1], [0.15, 0.62], [0.6, 0.15], [1.6, -0.45]],
  [[-0.6, 0.15], [0.1, 0.85], [0.9, 0.85], [1.6, 0.15]],
  [[1.5, -0.5], [0.9, 0.3], [0.3, 0.42], [-0.6, 1.25]],
];
export const PASS_S = 9, PAUSE_S = 2.4;

export const toPx = (v: number, size: number, box: number) => (v < 0 ? v * box : v > 1 ? size + (v - 1) * box : v * size);

export function bezier(q: [Pt, Pt, Pt, Pt], u: number): Pt {
  const m = 1 - u;
  const a = m * m * m, b = 3 * m * m * u, c = 3 * m * u * u, d = u * u * u;
  return [a * q[0][0] + b * q[1][0] + c * q[2][0] + d * q[3][0], a * q[0][1] + b * q[1][1] + c * q[2][1] + d * q[3][1]];
}

/** Heading of the resting pose (radians, screen space), for the cover's still. */
const restHeading = (W: number, H: number) => {
  const box = boxPx(W), q = PASSES[0];
  const a = bezier(q, 0), b = bezier(q, 0.02);
  return Math.atan2(toPx(b[1], H, box) - toPx(a[1], H, box), toPx(b[0], W, box) - toPx(a[0], W, box));
};

// ------------------------------------------------------------------ static SVG (pre-paint cover)
function svgPose(p: Pose) {
  const wing = (side: number) =>
    `<g transform="scale(${side},1) translate(${SHOULDER[0]},${SHOULDER[1]}) rotate(${deg(p.sweep)})">` +
    `<path d="${WING_IN}" transform="scale(${p.inner.toFixed(3)},1)"/>` +
    `<path d="${WING_OUT}" transform="translate(${(WRIST[0] * p.inner).toFixed(2)},${WRIST[1]}) rotate(${deg(p.bend)}) scale(${p.outer.toFixed(3)},1)"/></g>`;
  return { wings: wing(1) + wing(-1), rest: `<path d="${BODY}"/><path d="${p.tail}"/><path d="${NECK_HEAD}" transform="rotate(${deg(p.neck)},${NECK_PIVOT[0]},${NECK_PIVOT[1]})"/>` };
}
const deg = (r: number) => ((r * 180) / Math.PI).toFixed(2);

/** The resting dragon (time 0 of pass 0) as a soft shadow SVG; rotation is baked in for a typical screen. */
export function dragonSvg(headingRad: number, fade = 1) {
  const s = svgPose(pose(0));
  const rot = deg(headingRad + Math.PI / 2);
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${-BOX / 2} ${BOX_CY - BOX / 2} ${BOX} ${BOX}'>` +
    `<filter id='b' filterUnits='userSpaceOnUse' x='${-BOX / 2}' y='${BOX_CY - BOX / 2}' width='${BOX}' height='${BOX}'><feGaussianBlur stdDeviation='0.8'/></filter>` +
    `<g filter='url(#b)' opacity='${(DRAGON_OPACITY * clouds(0) * fade).toFixed(3)}' transform='rotate(${rot},0,${BOX_CY})'>` +
    `<g fill='none' stroke='${RIM}' stroke-width='3' stroke-linejoin='round'>${s.wings}</g>` +
    `<g fill='${SHADOW}'>${s.wings}${s.rest}</g></g></svg>`
  ).replace(/"/g, "'");
}

/**
 * CSS custom properties for the cover (globals.css draws them on the pre-paint cover): the resting dragon
 * as data URIs, for wide screens and portrait phones (their heading differs a little), plus the fainter
 * reduced-motion still.
 */
export function dragonCoverCss() {
  const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const wide = restHeading(1440, 900), tall = restHeading(390, 844);
  return (
    `:root{--intro-dragon:${uri(dragonSvg(wide))};--intro-dragon-portrait:${uri(dragonSvg(tall))};` +
    `--intro-dragon-still:${uri(dragonSvg(wide, STILL.fade))};--intro-dragon-still-portrait:${uri(dragonSvg(tall, STILL.fade))}}`
  );
}

/** The heading the cover's still was drawn with (portrait phones vs everything else). */
const coverHeading = (W: number, H: number) => (H > W ? restHeading(390, 844) : restHeading(1440, 900));

// ------------------------------------------------------------------ live sprite
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Dive sweep: the shadow rushes past the camera, bottom-right to top-left, growing as it comes. */
const SWEEP_MS = 900;

/**
 * One small canvas sprite (backing ≤ 480 px, shown at ~65–80 % of the screen's width, so the upscale itself
 * softens it, plus a CSS blur). Only the canvas's transform and opacity change per frame; while it is off
 * screen between passes nothing is drawn. Driven by the intro scene's clock, so it pauses with the tab.
 */
export function createDragonSprite(cv: HTMLCanvasElement, reduced: boolean) {
  const ctx = cv.getContext("2d")!;
  let W = 0, H = 0, S = 0, B = 0;
  let keep = { x: 0, y: 0, rx: 1, ry: 1 };
  let prevHeading: number | null = null, turn = 0, sweepStyled = false, hidden = false;

  const paint = (p: Pose, ghosts = 0) => {
    const k = B / BOX;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, B, B);
    ctx.setTransform(k, 0, 0, k, B / 2, B / 2 - BOX_CY * k);
    // motion blur for the dive: flat copies trailing behind (local +y)
    for (let g = ghosts; g > 0; g--) {
      ctx.globalAlpha = 0.28 / g;
      ctx.save();
      ctx.translate(0, g * 16);
      drawDragon(ctx, p, true);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    drawDragon(ctx, p);
  };
  const place = (x: number, y: number, heading: number, scale: number, opacity: number) => {
    cv.style.transform = `translate(${(x - S / 2).toFixed(1)}px,${(y - S / 2).toFixed(1)}px) rotate(${(heading + Math.PI / 2).toFixed(4)}rad) scale(${scale.toFixed(3)})`;
    cv.style.opacity = opacity.toFixed(3);
  };
  const hide = () => {
    if (hidden) return;
    hidden = true;
    cv.style.opacity = "0";
  };

  return {
    /** Viewport and the logo / Enter area the dragon fades behind (an ellipse around the stack). */
    resize(w: number, h: number, k: { x: number; y: number; rx: number; ry: number }) {
      W = w;
      H = h;
      keep = k;
      S = boxPx(W);
      B = Math.round(Math.min(480, Math.max(180, S / 2.6)));
      cv.width = cv.height = B;
      cv.style.width = cv.style.height = `${S.toFixed(1)}px`;
      cv.style.filter = "blur(3px)";
      sweepStyled = false;
      if (reduced) {
        // a still, faint shadow in the lower-left corner, exactly as the cover shows it
        paint(pose(0));
        place(toPx(STILL.at[0], W, S), toPx(STILL.at[1], H, S), coverHeading(W, H), STILL.scale, DRAGON_OPACITY * clouds(0) * STILL.fade);
      }
    },
    /** `t` = seconds since the intro took over from the cover; `act` = ms since Enter (−1 before). */
    frame(t: number, act: number) {
      if (reduced) return;
      if (act >= 0) {
        // the dive: one fast pass past the camera, above the smoke, then gone
        if (act > SWEEP_MS) return hide();
        hidden = false;
        if (!sweepStyled) {
          sweepStyled = true;
          cv.style.filter = `blur(${W < 640 ? 6 : 10}px)`;
        }
        const u = act / SWEEP_MS, e = u * u * (3 - 2 * u);
        const x = W + S * 0.55 - e * (W + S * 1.3), y = H + S * 0.5 - e * (H + S * 1.2);
        paint(pose(t, 0, 0.55), 3);
        place(x, y, Math.atan2(-(H + S * 1.2), -(W + S * 1.3)), 1.05 + 0.75 * e, 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.15)));
        return;
      }
      const cycle = PASS_S + PAUSE_S;
      const n = Math.floor(t / cycle), local = t - n * cycle;
      if (local > PASS_S) {
        prevHeading = null;
        return hide();
      }
      hidden = false;
      const q = PASSES[n === 0 ? 0 : 1 + ((n - 1) % (PASSES.length - 1))];
      const u = local / PASS_S;
      const a = bezier(q, u), b = bezier(q, Math.min(1, u + 0.01)), a0 = bezier(q, Math.max(0, u - 0.01));
      const x = toPx(a[0], W, S), y = toPx(a[1], H, S);
      let heading = Math.atan2(toPx(b[1], H, S) - toPx(a0[1], H, S), toPx(b[0], W, S) - toPx(a0[0], W, S));
      if (n === 0 && u < 0.12) {
        // ease out of the cover's still (its heading is baked for a typical screen)
        const h0 = coverHeading(W, H), m = smoothstep(0, 0.12, u);
        heading = h0 + Math.atan2(Math.sin(heading - h0), Math.cos(heading - h0)) * m;
      }
      // turn rate → the neck leans into the turn, the tail curls away
      if (prevHeading !== null) {
        const d = Math.atan2(Math.sin(heading - prevHeading), Math.cos(heading - prevHeading));
        turn += (Math.max(-1, Math.min(1, d * 40)) - turn) * 0.08;
      }
      prevHeading = heading;
      // never compete with the logo: fade further inside the ellipse around the logo and Enter button
      const dx = (x - keep.x) / keep.rx, dy = (y - keep.y) / keep.ry;
      const clear = 0.3 + 0.7 * smoothstep(0.55, 1.5, Math.hypot(dx, dy));
      const cloud = clouds(t);
      paint(pose(t, turn));
      place(x, y, heading, 1, DRAGON_OPACITY * clear * cloud);
    },
  };
}
