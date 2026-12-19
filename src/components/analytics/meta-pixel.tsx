"use client";

import { Suspense, useEffect } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { META_PIXEL_ID } from "@/constants/analytics";

type FbqFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: FbqFn;
  }
}

/**
 * The last path reported to the Pixel, and whether the base code's own
 * automatic `PageView` (fired once on init, below) has already been counted.
 *
 * Module scope, not a ref, for the same reason as `lastReportedPath` in
 * google-analytics.tsx: StrictMode double-mounts effects, and a per-instance
 * ref would double-count a page that has not changed.
 */
let lastReportedPath: string | null = null;
let hasSkippedInitialPageView = false;

/**
 * Sends one `PageView` per client-side navigation, after the first.
 *
 * The base code below already calls `fbq('track','PageView')` once on load,
 * so this effect's first run must be a no-op — only navigations after that
 * one should produce a second `PageView` call.
 */
function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) return;

    const query = searchParams?.toString() ?? "";
    const pagePath = query ? `${pathname}?${query}` : pathname;

    if (lastReportedPath === pagePath) return;
    lastReportedPath = pagePath;

    if (!hasSkippedInitialPageView) {
      hasSkippedInitialPageView = true;
      return;
    }

    window.fbq?.("track", "PageView");
  }, [pathname, searchParams]);

  return null;
}

/**
 * Loads the Meta Pixel after the page is interactive, same `afterInteractive`
 * strategy as `GoogleAnalytics` and for the same reason: off the critical path,
 * out of the prerendered HTML, runs once per document.
 */
export function MetaPixel() {
  return (
    <>
      <Script id="meta-pixel-base" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID}');
fbq('track', 'PageView');`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          alt=""
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
    </>
  );
}
