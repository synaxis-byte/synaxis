import { BOX, DRAGON_OPACITY, MARGIN, PASS_S, SPAN, SPAN_PHONE, SPAN_WIDE, STILL, dragonImage } from "./dragon";

/**
 * The intro's critical CSS, inlined in <head> by the root layout (before any stylesheet), so the intro is complete
 * and styled in the very first paint whatever loads later: night backdrop with the still of the real smoke, the
 * gliding dragon, Heuser mark, the crisp SYNAXIS logo, the subtitle, "Enter the portal" and Skip.
 * Everything keys off html[data-intro], set by the pre-paint script (layout.tsx) only when the intro plays:
 * - the intro's markup (IntroOverlay, server-rendered) carries style="display:none" and only shows through here;
 * - body::before/::after cover the page with the same backdrop until that markup has been parsed;
 * - data-intro="leave": Enter/Skip pressed before the intro's JavaScript arrived → a plain fade into the page;
 * - data-intro-bots: the JS arrived quickly (≤ 300 ms), so the microbots assemble the logo: its SVG stays hidden;
 * - data-intro-ready: the live scene has drawn its first frame and carries the logo on its canvas.
 * Server-only (string building, no DOM).
 */
const vw = (frac: number) => `${((frac * BOX * 100) / SPAN).toFixed(2)}vw`;
const mono = "var(--font-jetbrains),ui-monospace,SFMono-Regular,Menlo,monospace";
const glow = (lift: number, a: number, b: number, c: number) =>
  `0 ${lift}px 0 #7d0f18,0 0 ${a}px rgba(220,42,53,${c}),0 0 ${b}px rgba(192,75,217,${(c * 0.6).toFixed(2)})`;
const COVER = `html[data-intro]:not([data-intro="open"]) body`;

export function introCriticalCss() {
  return `
html[data-intro]{background:#090a1c;color-scheme:dark}
html[data-intro],html[data-intro] body{overflow:hidden;overscroll-behavior:none}
${COVER}::before,${COVER}::after{content:"";position:fixed;z-index:200;pointer-events:none}
${COVER}::before{inset:0}
${COVER}::after{inset:auto 0 0 0;height:min(32vh,max(130px,16vw));opacity:.8;background:url("/decor/skyline-night.svg?v=2") 50% 100%/cover no-repeat}
.intro-still,${COVER}::before{background:#090a1c url("/intro/smoke-landscape.webp") 50% 46%/cover no-repeat;background-image:image-set(url("/intro/smoke-landscape.avif") type("image/avif"),url("/intro/smoke-landscape.webp") type("image/webp"))}
@media (max-aspect-ratio:1/1){.intro-still,${COVER}::before{background-image:url("/intro/smoke-portrait.webp");background-image:image-set(url("/intro/smoke-portrait.avif") type("image/avif"),url("/intro/smoke-portrait.webp") type("image/webp"))}}
.intro-root{position:fixed;inset:0;z-index:201;outline:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
html[data-intro] .intro-root{display:block!important}
.intro-layer{position:absolute;inset:0}
.intro-still{overflow:hidden}
.intro-stack{position:absolute;inset:46% 0 auto;transform:translateY(-50%);display:flex;flex-direction:column;align-items:center;color:#fff;pointer-events:none;transition:opacity .15s}
.intro-heuser{display:flex;align-items:center;gap:12px;height:32px;max-width:calc(100vw - 2rem);white-space:nowrap}
.intro-heuser-mark{height:32px;width:auto;flex-shrink:0}
.intro-heuser-word{height:12px;width:auto;min-width:0;max-width:100%}
.intro-logo{display:block;width:min(66vw,70vh,600px);width:min(66vw,70dvh,600px);height:auto;aspect-ratio:890/126;margin-top:16px;overflow:visible}
.intro-sub{margin:16px 0 0;height:16px;padding:0 16px;display:flex;align-items:center;justify-content:center;text-align:center;font:600 10px/1 ${mono};text-transform:uppercase;letter-spacing:.18em;color:#e9e4f5;text-shadow:0 1px 10px rgba(5,5,20,.9)}
.intro-enter{margin-top:32px;pointer-events:auto;display:inline-flex;align-items:center;height:48px;padding:0 24px;border:0;border-radius:9999px;background:#dc2a35;color:#fff;font:700 13px/1 ${mono};letter-spacing:.16em;text-transform:uppercase;white-space:nowrap;cursor:pointer;box-shadow:${glow(6, 24, 48, 0.45)};transition:transform .3s cubic-bezier(.22,1,.36,1),background-color .3s,box-shadow .3s}
.intro-enter:hover{transform:translateY(-4px);background:#e8323e;box-shadow:${glow(10, 32, 72, 0.6)}}
.intro-enter:active{transform:none}
.intro-enter:focus-visible{outline:3px solid #fff;outline-offset:4px}
.intro-skip{position:absolute;right:16px;top:max(1rem,env(safe-area-inset-top));border:1px solid rgba(255,255,255,.25);border-radius:9999px;background:rgba(9,10,28,.4);padding:8px 16px;font:400 12px/16px ${mono};letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.8);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);cursor:pointer;transition:opacity .15s,background-color .15s}
.intro-skip:hover{background:rgba(255,255,255,.1)}
.intro-skip:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (min-width:640px){
.intro-heuser,.intro-heuser-mark{height:40px}.intro-heuser-word{height:14px}
.intro-logo{margin-top:24px}
.intro-sub{margin-top:24px;height:24px;font-size:14px;letter-spacing:.3em}
.intro-enter{margin-top:40px;height:56px;padding:0 36px;font-size:14px;letter-spacing:.22em}
}
.intro-root[data-diving] .intro-stack,.intro-root[data-diving] .intro-skip{opacity:0;pointer-events:none}
.intro-root[data-diving] .intro-enter{pointer-events:none}
html[data-intro-bots] .intro-logo,html[data-intro-ready] .intro-logo{visibility:hidden}
.intro-dragon{position:absolute;left:0;top:0;width:var(--ds);height:var(--ds);pointer-events:none;opacity:${DRAGON_OPACITY};mix-blend-mode:multiply;background:${dragonImage()} 0 0/100% 100% no-repeat;will-change:transform;
--ds:${vw(SPAN_PHONE)};--vh:100vh;--m:calc(var(--ds)*${MARGIN});
--xl:calc(-1*var(--m) - var(--ds)/2);--xr:calc(100vw + var(--m) - var(--ds)/2);--yb:calc(var(--vh) + var(--m) - var(--ds)/2);--yt:calc(-1*var(--m) - var(--ds)/2);
--ra:calc(atan2(calc(-1*(var(--vh) + 2*var(--m))),calc(100vw + 2*var(--m))) + 90deg);
--rb:calc(atan2(calc(-1*(var(--vh) + 2*var(--m))),calc(-1*(100vw + 2*var(--m)))) + 90deg);
translate:var(--xl) var(--yb);rotate:var(--ra);animation:intro-dragon ${2 * PASS_S}s linear infinite}
@supports (height:1dvh){.intro-dragon{--vh:100dvh}}
@media (min-width:640px){.intro-dragon{--ds:${vw(SPAN_WIDE)}}}
@keyframes intro-dragon{0%{translate:var(--xl) var(--yb);rotate:var(--ra)}50%{translate:var(--xr) var(--yt);rotate:var(--ra)}50.01%{translate:var(--xr) var(--yb);rotate:var(--rb)}to{translate:var(--xl) var(--yt);rotate:var(--rb)}}
.intro-root[data-diving] .intro-dragon{opacity:.45;filter:blur(6px);animation:intro-dragon-dive .9s cubic-bezier(.45,0,.55,1) forwards;
--rd:calc(atan2(calc(-1*(var(--vh) + 1.6*var(--ds))),calc(-1*(100vw + 1.6*var(--ds)))) + 90deg)}
@media (min-width:640px){.intro-root[data-diving] .intro-dragon{filter:blur(10px)}}
@keyframes intro-dragon-dive{from{translate:calc(100vw + .1*var(--ds)) calc(var(--vh) + .1*var(--ds));rotate:var(--rd);scale:1.05}to{translate:calc(-1.5*var(--ds)) calc(-1.5*var(--ds));rotate:var(--rd);scale:1.8}}
@media (prefers-reduced-motion:no-preference){
html[data-intro] .intro-logo{animation:intro-logo-in 1ms .3s backwards}
.intro-enter:not(:hover){animation:intro-pulse 2.6s cubic-bezier(.45,0,.55,1) infinite}
html[data-intro="leave"] .intro-root,html[data-intro="leave"] body::before,html[data-intro="leave"] body::after{transform:scale(1.06)}
}
@keyframes intro-logo-in{from{opacity:0}}
@keyframes intro-pulse{0%,to{box-shadow:${glow(6, 24, 48, 0.45)}}50%{box-shadow:${glow(6, 36, 80, 0.65)}}}
html[data-intro="leave"] .intro-root,html[data-intro="leave"] body::before,html[data-intro="leave"] body::after{opacity:0;transform-origin:50% 46%;transition:opacity .6s ease-in,transform .6s cubic-bezier(.4,0,1,1)}
@media (prefers-reduced-motion:reduce){
.intro-dragon,.intro-root[data-diving] .intro-dragon{animation:none;filter:none;opacity:${(DRAGON_OPACITY * STILL.fade).toFixed(3)};scale:${STILL.scale};translate:calc(${STILL.x * 100}vw - var(--ds)/2) calc(${STILL.y}*var(--vh) - var(--ds)/2)}
}`
    .replace(/\n/g, "")
    .replace(/;}/g, "}");
}
