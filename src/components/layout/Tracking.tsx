"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { collect, pixel, startSession } from "@/lib/track-client";

/** Loads the Meta Pixel (only when an ID is configured) and records sessions + page views. */
export function Tracking({ pixelId }: { pixelId?: string }) {
  return (
    <>
      {pixelId && /^\d{10,20}$/.test(pixelId) && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`if(window.self===window.top){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');}`}
        </Script>
      )}
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
    </>
  );
}

function PageViews() {
  const pathname = usePathname();
  const search = useSearchParams();
  const last = useRef("");
  const first = useRef(true);
  useEffect(() => {
    const path = `${pathname}${search.size ? `?${search}` : ""}`;
    if (last.current === path) return;
    last.current = path;
    startSession();
    collect({ type: "pageview", path });
    // The pixel snippet sends the first PageView itself; client-side navigations send the rest.
    if (!first.current) pixel("PageView");
    first.current = false;
  }, [pathname, search]);
  return null;
}
