"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Skyline } from "@/components/decor/Skyline";
import { HeuserMark, HeuserWordmark } from "@/components/brand/Heuser";
import { LOGO_LETTERS, LOGO_VIEWBOX, LOGO_X } from "@/components/brand/logo-paths";
import { bh6 } from "@/lib/bh6-assets";
import { createIntroScene, type IntroScene, type SceneMode } from "./intro-scene";

/**
 * Opening sequence (canvas + smoke in ./intro-scene.ts and ./smoke-gl.ts).
 * - The first frame is this component's server-rendered markup, styled by the critical CSS inlined in <head>
 *   (./intro-critical.ts) and shown only when the pre-paint script in app/layout.tsx sets html[data-intro]:
 *   the still of the real smoke, the dragon gliding across it once (pure CSS), Heuser mark, the crisp SYNAXIS logo,
 *   subtitle, "Enter the portal" and Skip. Nothing waits for JavaScript: Enter works from the first paint
 *   (before this code runs, the pre-paint script fades straight into the page).
 *   It plays on every full page load of "/" (never on client-side navigation). ?intro=full|off overrides.
 * - When this code runs, it takes over the same markup: the live smoke fades in over the still, and the logo
 *   moves onto the canvas (microbot shimmer, the cursor breaks bots off). Only if that happens within
 *   ASSEMBLE_WITHIN of the first paint do the microbots assemble the logo from nothing (its SVG is held back
 *   for those 300 ms by the critical CSS); later, the formed logo the visitor already sees just carries on.
 * - Enter: dive into the vortex → the smoke parts onto the real hero. Nothing but Enter starts the dive.
 * - Reduced motion: a still frame, then a crossfade. Skip intro is always there (and Escape); it skips only this time.
 */
const ASSEMBLE_WITHIN = 300;

/** Two soft red paper lanterns at the edges, out of focus (blurred, dim) and swaying slowly: depth, not decoration. */
function Lanterns() {
  const L = [
    { x: "4%", y: 70, s: 1.1, d: 0, blur: 3 },
    { x: "96%", y: 56, s: 1.15, d: 3.4, blur: 3 },
  ];
  return (
    <div aria-hidden className="intro-lanterns pointer-events-none absolute inset-x-0 top-0 h-[40vh] opacity-60">
      {L.map((l, i) => (
        <div key={i} className="absolute top-0 -translate-x-1/2" style={{ left: l.x, filter: `blur(${l.blur}px)` }}>
          <div className="flex origin-top flex-col items-center motion-safe:animate-[lantern-sway_9s_ease-in-out_infinite]" style={{ animationDelay: `-${l.d}s` }}>
            <div className="w-px bg-white/15" style={{ height: l.y }} />
            <svg viewBox="0 0 40 56" className="-mt-px drop-shadow-[0_0_14px_rgba(242,75,89,.45)]" style={{ width: 40 * l.s }}>
              <rect x="13" y="0" width="14" height="5" rx="1.5" fill="#2a0c14" />
              <ellipse cx="20" cy="28" rx="18" ry="22" fill="#B3202C" />
              <ellipse cx="20" cy="28" rx="11" ry="18" fill="#DC4250" />
              <ellipse cx="20" cy="27" rx="5" ry="11" fill="#FFD6DA" opacity=".4" />
              <rect x="13" y="48" width="14" height="5" rx="1.5" fill="#2a0c14" />
            </svg>
          </div>
        </div>
      ))}
    </div>
  );
}

export function IntroOverlay() {
  // "pending" until the pre-paint script's decision has been read (the server and the first client render)
  const [mode, setMode] = useState<SceneMode | "pending" | "off">("pending");
  const [diving, setDiving] = useState(false);
  const [drawn, setDrawn] = useState(false); // the scene has drawn its first frame
  const canvas = useRef<HTMLCanvasElement>(null);
  const glCanvas = useRef<HTMLCanvasElement>(null);
  const fallback = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const logo = useRef<SVGSVGElement>(null);
  const enterBtn = useRef<HTMLButtonElement>(null);
  const scene = useRef<IntroScene | null>(null);
  const started = useRef(false);
  const assemble = useRef(false);
  const queued = useRef<"enter" | "skip" | null>(null); // pressed before the scene existed: applied as soon as it does

  // Right after hydration: does the intro play (and is it early enough to assemble the logo)?
  useLayoutEffect(() => {
    const html = document.documentElement;
    const m = html.dataset.intro;
    /* eslint-disable react-hooks/set-state-in-effect -- reads what the pre-paint script decided */
    if (m === "leave") {
      // Enter was pressed before this code ran: let the pre-paint script's fade finish, then go
      const off = () => setMode("off");
      addEventListener("synaxis:intro-done", off, { once: true });
      return () => removeEventListener("synaxis:intro-done", off);
    }
    if (m !== "full") {
      setMode("off");
      return;
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // ms since the intro first appeared: no paint entry yet means nothing has been painted (or the tab opened in
    // the background), so the assembly is still news; without paint timing at all, keep the formed logo
    const paints = performance.getEntriesByType("paint");
    const fp = (paints.find((e) => e.name === "first-contentful-paint") ?? paints.find((e) => e.name === "first-paint"))?.startTime;
    const timed = typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes?.includes("paint");
    assemble.current = !reduced && (fp !== undefined ? performance.now() - fp <= ASSEMBLE_WITHIN : !!timed);
    if (assemble.current) html.dataset.introBots = "1"; // keeps the logo's SVG hidden: the bots build it
    html.dataset.introLive = "1"; // from now on Enter / Skip / Escape are handled here
    setMode(reduced ? "reduced" : "full");
    /* eslint-enable react-hooks/set-state-in-effect */
    scrollTo({ top: 0, left: 0, behavior: "instant" }); // land on the hero (a reload may have restored the old position)
    html.style.overflow = "hidden";
  }, []);

  // The canvas takes the logo over once the scene has drawn its first frame: the attribute flips on the next
  // frame (hiding the SVG), so the logo is never missing for a frame.
  useEffect(() => {
    if (!drawn) return;
    const r = requestAnimationFrame(() => (document.documentElement.dataset.introReady = "1"));
    return () => cancelAnimationFrame(r);
  }, [drawn]);

  // Modal focus: keyboard users get the Enter button, everyone else the dialog itself (a stray key does nothing).
  // Focus already inside (tabbed to before this code ran) stays where it is.
  const usedKeys = useRef(false);
  useEffect(() => {
    const k = () => (usedKeys.current = true);
    addEventListener("keydown", k, { once: true });
    return () => removeEventListener("keydown", k);
  }, []);
  const live = mode === "full" || mode === "reduced";
  useEffect(() => {
    if (!live || root.current?.contains(document.activeElement)) return;
    (usedKeys.current ? enterBtn.current : root.current)?.focus({ preventScroll: true });
  }, [live]);

  const finish = useCallback(() => {
    const html = document.documentElement;
    delete html.dataset.intro;
    delete html.dataset.introLive;
    delete html.dataset.introReady;
    delete html.dataset.introBots;
    html.style.overflow = "";
    if ("scrollRestoration" in history) history.scrollRestoration = "auto"; // turned off by the pre-paint script
    dispatchEvent(new Event("synaxis:intro-done")); // deferred work (analytics, effects) waits for this (whenIdle)
    document.querySelector<HTMLElement>("#main")?.focus({ preventScroll: true });
    setTimeout(() => {
      delete html.dataset.heroEnter;
      document.querySelectorAll<HTMLElement>("[data-hero-fly]").forEach((el) => {
        el.style.removeProperty("--fly-x");
        el.style.removeProperty("--fly-y");
      });
    }, 1800);
    setMode("off");
  }, []);

  const enter = useCallback(() => {
    if (started.current) return;
    if (!scene.current) {
      queued.current ??= "enter";
      return;
    }
    started.current = true;
    scene.current.hover(false);
    setDiving(true);
    scene.current.activate();
  }, []);

  const skip = useCallback(() => {
    started.current = true;
    setDiving(true);
    if (scene.current) scene.current.skip();
    else queued.current = "skip";
  }, []);

  useEffect(() => {
    if (mode !== "full" && mode !== "reduced") return;
    const html = document.documentElement;
    let s: IntroScene;
    try {
      s = createIntroScene({
        canvas: canvas.current!,
        glCanvas: glCanvas.current!,
        fallback: fallback.current!,
        root: root.current!,
        shell: shell.current!,
        stack: stack.current!,
        logo: logo.current!,
        mode,
        assemble: assemble.current,
        forceCss: new URLSearchParams(location.search).get("smoke") === "css", // testing aid: the no-WebGL path
        baymaxSrc: `/_next/image?url=${encodeURIComponent(bh6("hiro-baymax-flying").src)}&w=640&q=75`,
        ev: {
          // the server-rendered logo stays until the scene has drawn its first frame; then the canvas carries it
          ready: () => setDrawn(true),
          open: (x, y) => {
            scrollTo({ top: 0, left: 0, behavior: "instant" }); // still covered: the page is revealed at the hero
            // Baymax lands in the hero from the portal's centre (globals.css: hero-fly)
            document.querySelectorAll<HTMLElement>("[data-hero-fly]").forEach((el) => {
              const r = el.getBoundingClientRect();
              el.style.setProperty("--fly-x", `${(x - (r.left + r.width / 2)).toFixed(0)}px`);
              el.style.setProperty("--fly-y", `${(y - (r.top + r.height / 2)).toFixed(0)}px`);
            });
            html.dataset.heroEnter = "1";
            html.dataset.intro = "open"; // drops the cover behind: the smoke now reveals the real page
          },
          done: finish,
        },
      });
    } catch {
      // the scene could not start: the server-rendered intro stays, and Enter falls back to the plain fade
      delete html.dataset.introLive;
      delete html.dataset.introBots;
      return;
    }
    scene.current = s;
    if (queued.current === "skip") s.skip();
    else if (queued.current === "enter") enter();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && skip();
    addEventListener("keydown", onKey);
    return () => {
      s.destroy();
      scene.current = null;
      removeEventListener("keydown", onKey);
    };
  }, [mode, finish, skip, enter]);

  if (mode === "off") return null;
  const glow = (on: boolean) => scene.current?.hover(on && !started.current);

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Synaxis intro"
      tabIndex={-1}
      // shown only by the critical CSS when the intro plays (html[data-intro]); never unstyled
      style={{ display: "none" }}
      className="intro-root"
      data-diving={diving ? "" : undefined}
      onPointerMove={(e) => e.pointerType === "mouse" && scene.current?.pointer({ x: e.clientX, y: e.clientY })}
      onPointerLeave={() => scene.current?.pointer(null)}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse" && !(e.target as HTMLElement).closest("button")) scene.current?.tap(e.clientX, e.clientY);
      }}
    >
      {/* the night sky: the still of the smoke (until the live smoke covers it), lanterns, the skyline */}
      <div ref={shell} className="intro-still intro-layer">
        <Lanterns />
        <Skyline variant="night" eager className="absolute inset-x-0 bottom-0 h-[min(32vh,max(130px,16vw))] w-full opacity-80" />
      </div>
      {/* the live smoke: WebGL, or (no WebGL / slow device) layered CSS gradients */}
      <canvas ref={glCanvas} aria-hidden className="intro-layer" />
      <div ref={fallback} aria-hidden className="intro-smoke-css intro-layer hidden" />
      {/* the Dragon Forge dragon: a soft shadow multiplied into the clouds, gliding across once on load (pure CSS) */}
      <div aria-hidden className="intro-dragon" />
      {/* dust, orbiting bots, the canvas logo, the dive */}
      <canvas ref={canvas} aria-hidden className="intro-layer pointer-events-none" />
      {/* film grain over everything */}
      <div aria-hidden className="intro-grain pointer-events-none absolute -inset-[50%]" />

      <div ref={stack} className="intro-stack">
        {/* Heuser mark + the traced HEUSER COLLEGE wordmark (one line; shrinks rather than wraps on narrow phones) */}
        <div className="intro-heuser">
          <HeuserMark className="intro-heuser-mark" />
          <HeuserWordmark title="Heuser College" className="intro-heuser-word" />
        </div>
        {/* the crisp logo; the scene draws the same paths in the same place and takes over from it */}
        <svg ref={logo} viewBox={LOGO_VIEWBOX} className="intro-logo" role="img" aria-label="Synaxis">
          <path d={LOGO_LETTERS} fill="#fff" fillRule="evenodd" />
          <path d={LOGO_X} fill="#DC2A35" fillRule="evenodd" />
        </svg>
        <p className="intro-sub">Season 1 · 15–17 Jan 2027 · Karachi</p>
        <button
          ref={enterBtn}
          type="button"
          data-intro-enter
          onClick={enter}
          onPointerEnter={() => glow(true)}
          onPointerLeave={() => glow(false)}
          onFocus={(e) => glow(e.currentTarget.matches(":focus-visible"))}
          onBlur={() => glow(false)}
          className="intro-enter"
        >
          Enter the portal
        </button>
      </div>

      <button type="button" data-intro-skip onClick={skip} className="intro-skip">
        Skip intro
      </button>
      <style>{`@keyframes lantern-sway{0%,100%{transform:rotate(-1.8deg)}50%{transform:rotate(1.8deg)}}`}</style>
    </div>
  );
}
