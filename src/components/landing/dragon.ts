/**
 * The Dragon Forge dragon: an original top-down silhouette, wings spread in a glide, crossing the intro sky as a
 * soft shadow cast through the clouds. One SVG path, no moving parts. It is pure CSS (intro-critical.ts): an
 * element with this SVG as its background, multiplied into the smoke. It glides across once as the page loads,
 * in a straight linear pass from beyond the bottom-left corner to beyond the top-right one, then stays off
 * screen. It needs no JavaScript and never hands over between layers.
 *
 * Local units: the dragon faces up (−y), shoulders at the origin, wingspan ≈ 218, head tip y −89, tail tip ≈ +187.
 * The SVG box is 300 × 300 units centred on (0, 50); the element is rotated about its centre to face its travel.
 * Server-only data: no DOM access.
 */

export const BOX = 300;
export const BOX_CY = 50;
export const SPAN = 218;
/** Shadow opacity; the wingspan as a fraction of the screen width on phones (< 640 px) and wider screens. */
export const DRAGON_OPACITY = 0.32;
export const SPAN_PHONE = 0.78, SPAN_WIDE = 0.65;
/** The one pass, corner to corner (s), and how far beyond the corners it starts and ends (in boxes). */
export const PASS_S = 1.8;
export const MARGIN = 0.42;
/** Reduced motion: a smaller, fainter still in the lower-left corner (centre as fractions of the screen). */
export const STILL = { x: 0.11, y: 0.7, scale: 0.62, fade: 0.75 };

/** The whole dragon in its glide pose (wings, body, neck and head, tail) as one path. */
export const DRAGON_PATH =
  "M8.9,-19 C23.6,-26.4 38.5,-31.9 53.5,-32.3 L55.7,-24.4 C48.2,-9.2 49.5,2.8 49.9,14.8 Q31.7,9.3 10.2,26 Z M53.6,-32.3 C71.8,-35.8 91.6,-31.2 109.3,-19.7 Q94.2,-15.1 91.7,-0.2 Q81.8,-2.5 73.3,14.3 Q61.5,6.9 40.2,16.3 L41.6,-29.7 Z M-8.9,-19 C-23.6,-26.4 -38.5,-31.9 -53.5,-32.3 L-55.7,-24.4 C-48.2,-9.2 -49.5,2.8 -49.9,14.8 Q-31.7,9.3 -10.2,26 Z M-53.6,-32.3 C-71.8,-35.8 -91.6,-31.2 -109.3,-19.7 Q-94.2,-15.1 -91.7,-0.2 Q-81.8,-2.5 -73.3,14.3 Q-61.5,6.9 -40.2,16.3 L-41.6,-29.7 Z M0,-28 C10,-28 13,-14 12,0 C11,18 8,32 5,46 L-5,46 C-8,32 -11,18 -12,0 C-13,-14 -10,-28 0,-28 Z M8,28 L18,38 L15,43 L6,36 Z M-8,28 L-18,38 L-15,43 L-6,36 Z M-6,-20 C-5,-38 -4,-50 -4,-60 C-8,-62 -9,-68 -7,-74 L-3,-84 L0,-89 L3,-84 L7,-74 C9,-68 8,-62 4,-60 C4,-50 5,-38 6,-20 Z M-5,-66 L-14,-56 L-4,-62 Z M5,-66 L14,-56 L4,-62 Z M-7.2,42 L-7.5,52.5 L-8.2,63.2 L-8.9,74.2 L-9.1,85.5 L-8.5,96.8 L-7,108.1 L-5,119.1 L-3,129.9 L-1.5,140.7 L-0.8,151.5 L-1,162.4 L-1.7,173.3 L-8.2,174.6 -2.7,187.3 5.7,176.2 L-0.4,173.5 L1.5,162.6 L2.7,151.5 L3.1,140.3 L2.7,129.2 L1.8,118.2 L0.9,107.4 L0.5,96.7 L0.9,86.1 L2.2,75.5 L4,64.6 L5.8,53.5 L7.2,42 Z";

/** The dragon facing up as a soft shadow (slightly blurred, faint red rim) on a transparent 300 × 300 box. */
export function dragonSvg() {
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${-BOX / 2} ${BOX_CY - BOX / 2} ${BOX} ${BOX}'>` +
    `<filter id='b' filterUnits='userSpaceOnUse' x='${-BOX / 2}' y='${BOX_CY - BOX / 2}' width='${BOX}' height='${BOX}'><feGaussianBlur stdDeviation='0.8'/></filter>` +
    `<path filter='url(#b)' d='${DRAGON_PATH}' fill='#140b2e' stroke='rgba(232,50,62,.6)' stroke-width='3' stroke-linejoin='round' paint-order='stroke'/></svg>`
  );
}

/** The SVG as a CSS url() value. */
export const dragonImage = () => `url("data:image/svg+xml,${encodeURIComponent(dragonSvg())}")`;
