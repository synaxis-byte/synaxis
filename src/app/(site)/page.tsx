import type { Metadata } from "next";
import { preload } from "react-dom";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, pageMeta } from "@/lib/seo";
import { Home } from "@/components/home/Home";
import { IntroOverlay } from "@/components/landing/IntroOverlay";

export const metadata: Metadata = {
  ...pageMeta("/", DEFAULT_TITLE, DEFAULT_DESCRIPTION),
  title: { absolute: DEFAULT_TITLE },
};

/**
 * "/" = the home page + the intro. Crawlers and audit tools get /home-static instead (src/proxy.ts).
 * The intro's first frame is server-rendered (IntroOverlay) and styled by inline CSS, so its one image, the still
 * of the smoke, is preloaded from the HTML at high priority (only the orientation that will show). The hero's
 * art waits under the intro, so it is not preloaded here (it would compete with the intro for the network).
 */
export default function HomePage() {
  preload("/intro/smoke-landscape.avif", { as: "image", type: "image/avif", fetchPriority: "high", media: "(min-aspect-ratio: 10001/10000)" });
  preload("/intro/smoke-portrait.avif", { as: "image", type: "image/avif", fetchPriority: "high", media: "(max-aspect-ratio: 1/1)" });
  return (
    <>
      <IntroOverlay />
      <Home intro />
    </>
  );
}
