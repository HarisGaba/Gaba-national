"use client";

import { useState } from "react";
import type { Faq } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

export function FaqAccordion({ faqs }: { faqs: Faq[] }) {
  const [open, setOpen] = useState<string | null>(faqs[0]?.id ?? null);
  if (!faqs.length) return null;
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-white">
      {faqs.map((f) => {
        const isOpen = open === f.id;
        return (
          <li key={f.id}>
            <h3>
              <button
                onClick={() => setOpen(isOpen ? null : f.id)}
                aria-expanded={isOpen}
                aria-controls={`faq-${f.id}`}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold hover:text-brand"
              >
                {f.question}
                <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line transition", isOpen && "rotate-45 border-brand bg-brand text-white")}>
                  <Icon name="plus" size={15} />
                </span>
              </button>
            </h3>
            <div id={`faq-${f.id}`} hidden={!isOpen} className="whitespace-pre-line px-5 pb-5 text-sm leading-6 text-ink-soft">
              {f.answer}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
