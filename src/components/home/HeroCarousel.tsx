"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HeroSlide } from "@/types/catalog";
import { ArtDirectedImage } from "@/components/ui/ArtDirectedImage";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = slides.length;
  const go = useCallback((i: number) => setIndex(((i % n) + n) % n), [n]);

  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, paused]);

  if (!n) return null;

  return (
    <section
      className="relative overflow-hidden bg-surface"
      aria-roledescription="carousel"
      aria-label="Promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div className="flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s, i) => (
          <div key={s.id} className="relative w-full shrink-0" aria-hidden={i !== index} aria-roledescription="slide" aria-label={`${i + 1} of ${n}`}>
            <Link href={s.ctaHref || "/shop"} tabIndex={i === index ? 0 : -1} className="block" aria-label={s.title || s.ctaLabel || "View offer"}>
              <ArtDirectedImage
                desktop={s.imageDesktop}
                mobile={s.imageMobile}
                alt={[s.title, s.subtitle].filter(Boolean).join(": ") || "Gaba National offer"}
                width={1280}
                height={400}
                breakpoint={767}
                priority={i === 0}
                className="aspect-[3/2] w-full object-cover md:aspect-[16/5]"
              />
            </Link>
            {s.showText && (s.title || s.subtitle) && (
              <div className="pointer-events-none absolute inset-0 flex items-center bg-gradient-to-r from-black/60 via-black/20 to-transparent">
                <div className="container-page">
                  <div className="max-w-lg text-white">
                    {s.title && <h2 className="font-display text-3xl font-black uppercase leading-[0.95] sm:text-5xl lg:text-6xl">{s.title}</h2>}
                    {s.subtitle && <p className="mt-3 text-sm text-white/85 sm:text-lg">{s.subtitle}</p>}
                    {s.ctaLabel && (
                      <span className="pointer-events-auto mt-6 inline-flex">
                        <Link href={s.ctaHref} className="btn-brand px-6 py-3 uppercase tracking-wide" tabIndex={i === index ? 0 : -1}>
                          {s.ctaLabel} <Icon name="arrow" size={16} />
                        </Link>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
            {!s.showText && s.ctaLabel && (
              <Link
                href={s.ctaHref}
                tabIndex={-1}
                className="absolute left-4 hidden items-center gap-1.5 rounded-full bg-ink/90 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white backdrop-blur transition hover:bg-brand xl:bottom-8 xl:left-[4%] xl:inline-flex"
              >
                {s.ctaLabel} <Icon name="arrow" size={14} />
              </Link>
            )}
          </div>
        ))}
      </div>

      {n > 1 && (
        <>
          <button onClick={() => go(index - 1)} className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow-md hover:bg-white lg:grid" aria-label="Previous slide">
            <Icon name="chevron-left" size={20} />
          </button>
          <button onClick={() => go(index + 1)} className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow-md hover:bg-white lg:grid" aria-label="Next slide">
            <Icon name="chevron-right" size={20} />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
            {slides.map((s, i) => (
              <button
                key={s.id}
                onClick={() => go(i)}
                className={cn("h-2 rounded-full transition-all", i === index ? "w-7 bg-brand" : "w-2 bg-white/80 hover:bg-white")}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === index}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
