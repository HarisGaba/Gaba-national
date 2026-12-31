import Link from "next/link";
import { Fragment } from "react";
import type { ContentBlock } from "@/types/catalog";
import { SmartImage } from "@/components/ui/SmartImage";
import { cn, isExternal } from "@/lib/utils";

/** Inline formatting: **bold**, *italic*, [link](url). Rendered as React elements only (no raw HTML). */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const bold = part.match(/^\*\*([^*]+)\*\*$/);
        if (bold) return <strong key={i} className="font-semibold text-ink">{bold[1]}</strong>;
        const em = part.match(/^\*([^*]+)\*$/);
        if (em) return <em key={i}>{em[1]}</em>;
        const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (link && /^(https?:\/\/|\/|mailto:|tel:)/.test(link[2])) {
          return isExternal(link[2]) ? (
            <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline-offset-2 hover:underline">
              {link[1]}
            </a>
          ) : (
            <Link key={i} href={link[2]} className="font-semibold text-brand underline-offset-2 hover:underline">
              {link[1]}
            </Link>
          );
        }
        return (
          <Fragment key={i}>
            {part.split("\n").map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </Fragment>
        );
      })}
    </>
  );
}

const TONE = {
  info: "border-sky-200 bg-sky-50 text-sky-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

export function ContentBlocks({ blocks, className }: { blocks: ContentBlock[]; className?: string }) {
  return (
    <div className={cn("space-y-5 text-[15px] leading-7 text-ink-soft", className)}>
      {blocks.map((b) => {
        switch (b.type) {
          case "heading":
            return b.level === 3 ? (
              <h3 key={b.id} className="pt-2 font-display text-lg font-bold text-ink">
                <Inline text={b.text ?? ""} />
              </h3>
            ) : (
              <h2 key={b.id} className="pt-3 font-display text-xl font-bold text-ink sm:text-2xl">
                <Inline text={b.text ?? ""} />
              </h2>
            );
          case "paragraph":
            return (
              <p key={b.id}>
                <Inline text={b.text ?? ""} />
              </p>
            );
          case "list": {
            const Tag = b.ordered ? "ol" : "ul";
            return (
              <Tag key={b.id} className={cn("space-y-1.5 pl-5", b.ordered ? "list-decimal marker:font-bold marker:text-brand" : "list-disc marker:text-brand")}>
                {(b.items ?? []).map((item, i) => (
                  <li key={i}>
                    <Inline text={item} />
                  </li>
                ))}
              </Tag>
            );
          }
          case "image":
            return (
              <figure key={b.id}>
                <SmartImage src={b.src ?? ""} alt={b.alt || b.caption || ""} sizes="(max-width: 767px) 100vw, 768px" width={1200} height={800} className="h-auto w-full rounded-xl border border-line object-cover" />
                {b.caption && <figcaption className="mt-2 text-center text-xs text-muted">{b.caption}</figcaption>}
              </figure>
            );
          case "callout":
            return (
              <div key={b.id} className={cn("rounded-lg border px-4 py-3 text-sm leading-6", TONE[b.tone ?? "info"])}>
                <Inline text={b.text ?? ""} />
              </div>
            );
          case "button":
            return (
              <p key={b.id}>
                {isExternal(b.href ?? "") ? (
                  <a href={b.href} target="_blank" rel="noopener noreferrer" className="btn-brand">
                    {b.text}
                  </a>
                ) : (
                  <Link href={b.href || "/"} className="btn-brand">
                    {b.text}
                  </Link>
                )}
              </p>
            );
          default:
            return <hr key={b.id} className="border-line" />;
        }
      })}
    </div>
  );
}
