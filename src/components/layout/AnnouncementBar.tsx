"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

/** Top info strip: contact on the left, rotating promo in the middle, quick links on the right. */
export function AnnouncementBar({ messages, phone, email }: { messages: string[]; phone?: string; email?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 5000);
    return () => clearInterval(t);
  }, [messages.length]);
  if (!messages.length && !phone && !email) return null;

  return (
    <div className="bg-navy text-white">
      <div className="container-page grid min-h-9 grid-cols-1 items-center gap-4 py-1.5 text-[11.5px] font-medium sm:text-[12.5px] lg:grid-cols-[1fr_auto_1fr]">
        <div className="hidden items-center gap-4 lg:flex">
          {phone && (
            <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100">
              <Icon name="phone" size={13} /> {phone}
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} className="hidden items-center gap-1.5 opacity-90 hover:opacity-100 xl:inline-flex">
              <Icon name="mail" size={13} /> {email}
            </a>
          )}
        </div>
        {messages.length > 0 ? (
          <p key={i} className="animate-fade-in text-balance text-center leading-snug tracking-wide" aria-live="polite">
            {messages[i % messages.length]}
          </p>
        ) : (
          <span />
        )}
        <div className="hidden items-center justify-end gap-4 lg:flex">
          <Link href="/track" className="inline-flex items-center gap-1.5 whitespace-nowrap opacity-90 hover:opacity-100">
            <Icon name="truck" size={14} /> Track order
          </Link>
          <Link href="/contact" className="whitespace-nowrap opacity-90 hover:opacity-100">
            Help &amp; contact
          </Link>
        </div>
      </div>
    </div>
  );
}
