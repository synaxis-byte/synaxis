/**
 * The Dragon Forge dragon: an original top-down silhouette, wings spread in a glide, that drifts through the
 * intro sky as a soft shadow cast through the clouds. No flapping, no moving parts: one SVG path, painted once
 * into a small canvas sprite that only moves (transform + opacity). It sits just above the smoke (the WebGL
 * clouds are nearly opaque, so anything behind them is invisible) and multiplies into it like a shadow; the
 * dust and embers (2D canvas) still drift over it. The same path renders the pre-paint cover's static SVG.
 *
 * Local units: the dragon faces up (−y), shoulders at the origin, wingspan ≈ 218, head tip y −89, tail tip ≈ +187.
 * The sprite box is 300 × 300 units centred on (0, 50).
 * No DOM or canvas access at import time: layout.tsx (server) imports `dragonCoverCss` from here.
 */

export const BOX = 300;
export const BOX_CY = 50;
const SPAN = 218;
/** Shadow opacity, and the wingspan as a fraction of the screen width (phones / wider screens). */
export const DRAGON_OPACITY = 0.32;
export const spanFrac = (w: number) => (w < 640 ? 0.78 : 0.65);
/** Sprite box size in CSS px for a viewport width. */
export const boxPx = (w: number) => (w * spanFrac(w) * BOX) / SPAN;

/** The whole dragon in its glide pose (wings, body, neck and head, tail) as one path. */
export const DRAGON_PATH =
  "M8.9,-19 C23.6,-26.4 38.5,-31.9 53.5,-32.3 L55.7,-24.4 C48.2,-9.2 49.5,2.8 49.9,14.8 Q31.7,9.3 10.2,26 Z M53.6,-32.3 C71.8,-35.8 91.6,-31.2 109.3,-19.7 Q94.2,-15.1 91.7,-0.2 Q81.8,-2.5 73.3,14.3 Q61.5,6.9 40.2,16.3 L41.6,-29.7 Z M-8.9,-19 C-23.6,-26.4 -38.5,-31.9 -53.5,-32.3 L-55.7,-24.4 C-48.2,-9.2 -49.5,2.8 -49.9,14.8 Q-31.7,9.3 -10.2,26 Z M-53.6,-32.3 C-71.8,-35.8 -91.6,-31.2 -109.3,-19.7 Q-94.2,-15.1 -91.7,-0.2 Q-81.8,-2.5 -73.3,14.3 Q-61.5,6.9 -40.2,16.3 L-41.6,-29.7 Z M0,-28 C10,-28 13,-14 12,0 C11,18 8,32 5,46 L-5,46 C-8,32 -11,18 -12,0 C-13,-14 -10,-28 0,-28 Z M8,28 L18,38 L15,43 L6,36 Z M-8,28 L-18,38 L-15,43 L-6,36 Z M-6,-20 C-5,-38 -4,-50 -4,-60 C-8,-62 -9,-68 -7,-74 L-3,-84 L0,-89 L3,-84 L7,-74 C9,-68 8,-62 4,-60 C4,-50 5,-38 6,-20 Z M-5,-66 L-14,-56 L-4,-62 Z M5,-66 L14,-56 L4,-62 Z M-7.2,42 L-7.5,52.5 L-8.2,63.2 L-8.9,74.2 L-9.1,85.5 L-8.5,96.8 L-7,108.1 L-5,119.1 L-3,129.9 L-1.5,140.7 L-0.8,151.5 L-1,162.4 L-1.7,173.3 L-8.2,174.6 -2.7,187.3 5.7,176.2 L-0.4,173.5 L1.5,162.6 L2.7,151.5 L3.1,140.3 L2.7,129.2 L1.8,118.2 L0.9,107.4 L0.5,96.7 L0.9,86.1 L2.2,75.5 L4,64.6 L5.8,53.5 L7.2,42 Z";

const SHADOW = "#140b2e";
const RIM = "rgba(232,50,62,.6)";

// ------------------------------------------------------------------ the glide
/**
 * One straight, steady pass from beyond the bottom-left corner to beyond the top-right one, then a pause,
 * then again. Positions run 0…1 across the screen; below 0 / above 1 is past that edge in sprite boxes,
 * so the dragon starts and ends fully off screen whatever the aspect ratio.
 */
type Pt = [number, number];
export const FROM: Pt = [-0.42, 1.42];
export const TO: Pt = [1.42, -0.42];
export const PASS_S = 9, PAUSE_S = 2.5;
/** Where on the line (0…1) the pre-paint cover shows it; the first pass starts from there. */
export const REST_U = 0.36;
/** Reduced motion: a smaller, fainter still in the lower-left corner (globals.css mirrors these). */
export const STILL = { at: [0.11, 0.7] as Pt, scale: 0.62, fade: 0.75 };

export const toPx = (v: number, size: number, box: number) => (v < 0 ? v * box : v > 1 ? size + (v - 1) * box : v * size);
const at = (u: number, W: number, H: number, S: number): Pt => [
  toPx(FROM[0], W, S) + (toPx(TO[0], W, S) - toPx(FROM[0], W, S)) * u,
  toPx(FROM[1], H, S) + (toPx(TO[1], H, S) - toPx(FROM[1], H, S)) * u,
];
/** Direction of travel (radians, screen space): constant along the straight line. */
export const heading = (W: number, H: number) => {
  const S = boxPx(W), a = at(0, W, H, S), b = at(1, W, H, S);
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
};

// ------------------------------------------------------------------ static SVG (pre-paint cover)
const deg = (r: number) => ((r * 180) / Math.PI).toFixed(2);

/** The dragon as a soft shadow SVG, rotated to face `headingRad` (baked for a typical screen). */
export function dragonSvg(headingRad: number, fade = 1) {
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${-BOX / 2} ${BOX_CY - BOX / 2} ${BOX} ${BOX}'>` +
    `<filter id='b' filterUnits='userSpaceOnUse' x='${-BOX / 2}' y='${BOX_CY - BOX / 2}' width='${BOX}' height='${BOX}'><feGaussianBlur stdDeviation='0.8'/></filter>` +
    `<g filter='url(#b)' opacity='${(DRAGON_OPACITY * fade).toFixed(3)}' transform='rotate(${deg(headingRad + Math.PI / 2)},0,${BOX_CY})'>` +
    `<path d='${DRAGON_PATH}' fill='${SHADOW}' stroke='${RIM}' stroke-width='3' stroke-linejoin='round' paint-order='stroke'/></g></svg>`
  );
}

/**
 * CSS custom properties for the cover (globals.css draws them on the pre-paint cover): the dragon where the
 * first pass starts, for wide screens and portrait phones (the diagonal's angle differs), plus the fainter
 * reduced-motion still.
 */
export function dragonCoverCss() {
  const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const wide = heading(1440, 900), tall = heading(390, 844);
  return (
    `:root{--intro-dragon:${uri(dragonSvg(wide))};--intro-dragon-portrait:${uri(dragonSvg(tall))};` +
    `--intro-dragon-still:${uri(dragonSvg(wide, STILL.fade))};--intro-dragon-still-portrait:${uri(dragonSvg(tall, STILL.fade))}}`
  );
}

/** The heading the cover was drawn with (portrait screens vs everything else). */
const coverHeading = (W: number, H: number) => (H > W ? heading(390, 844) : heading(1440, 900));

// ------------------------------------------------------------------ live sprite
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Dive sweep: the shadow rushes past the camera, bottom-right to top-left, growing as it comes. */
const SWEEP_MS = 900;

/**
 * One small canvas sprite (backing ≤ 480 px, shown at ~65–80 % of the screen's width, so the upscale itself
 * softens it, plus a CSS blur). It is painted on resize only; each frame changes just its transform and
 * opacity, and nothing at all while it is off screen. Driven by the intro scene's clock, so it pauses with the tab.
 */
export function createDragonSprite(cv: HTMLCanvasElement, reduced: boolean) {
  const ctx = cv.getContext("2d")!;
  const path = new Path2D(DRAGON_PATH);
  let W = 0, H = 0, S = 0, B = 0;
  let keep = { x: 0, y: 0, rx: 1, ry: 1 };
  let sweeping = false, hidden = false;

  /** `trail` adds flat copies behind it (local +y) for the dive's motion blur. */
  const paint = (trail = false) => {
    const k = B / BOX;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, B, B);
    ctx.setTransform(k, 0, 0, k, B / 2, B / 2 - BOX_CY * k);
    ctx.fillStyle = SHADOW;
    if (trail) {
      for (let g = 3; g > 0; g--) {
        ctx.globalAlpha = 0.28 / g;
        ctx.save();
        ctx.translate(0, g * 16);
        ctx.fill(path);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // the faint red rim: stroked under the fill, so only its outer half shows
    ctx.strokeStyle = RIM;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.stroke(path);
    ctx.fill(path);
  };
  const place = (x: number, y: number, rad: number, scale: number, opacity: number) => {
    cv.style.transform = `translate(${(x - S / 2).toFixed(1)}px,${(y - S / 2).toFixed(1)}px) rotate(${(rad + Math.PI / 2).toFixed(4)}rad) scale(${scale.toFixed(3)})`;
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
      sweeping = false;
      paint();
      // reduced motion: a still, faint shadow in the lower-left corner, exactly as the cover shows it
      if (reduced) place(toPx(STILL.at[0], W, S), toPx(STILL.at[1], H, S), coverHeading(W, H), STILL.scale, DRAGON_OPACITY * STILL.fade);
    },
    /** `t` = seconds since the intro took over from the cover; `act` = ms since Enter (−1 before). */
    frame(t: number, act: number) {
      if (reduced) return;
      if (act >= 0) {
        // the dive: one fast pass past the camera, above the smoke, then gone
        if (act > SWEEP_MS) return hide();
        hidden = false;
        if (!sweeping) {
          sweeping = true;
          cv.style.filter = `blur(${W < 640 ? 6 : 10}px)`;
          paint(true);
        }
        const u = act / SWEEP_MS, e = u * u * (3 - 2 * u);
        const x = W + S * 0.55 - e * (W + S * 1.3), y = H + S * 0.5 - e * (H + S * 1.2);
        place(x, y, Math.atan2(-(H + S * 1.2), -(W + S * 1.3)), 1.05 + 0.75 * e, 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.15)));
        return;
      }
      // a steady glide: the first pass picks up where the cover left it, so it covers the rest of the line in proportion
      const first = PASS_S * (1 - REST_U), cycle = PASS_S + PAUSE_S;
      let u: number;
      if (t < first) u = REST_U + t / PASS_S;
      else {
        const local = (t - first) % cycle - PAUSE_S;
        if (local < 0) return hide();
        u = local / PASS_S;
      }
      hidden = false;
      const [x, y] = at(u, W, H, S);
      // the cover's angle is baked for a typical screen: ease into this screen's diagonal over the first second
      const h1 = heading(W, H), h0 = coverHeading(W, H), m = smoothstep(0, 1, t);
      const rad = h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * m;
      // never compete with the logo: fade further inside the ellipse around the logo and Enter button
      const dx = (x - keep.x) / keep.rx, dy = (y - keep.y) / keep.ry;
      const clear = 0.35 + 0.65 * smoothstep(0.55, 1.5, Math.hypot(dx, dy));
      place(x, y, rad, 1, DRAGON_OPACITY * clear);
    },
  };
}
