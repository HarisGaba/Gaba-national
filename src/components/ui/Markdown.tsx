import { Fragment } from "react";

/**
 * Tiny, safe Markdown subset for blog posts: ## / ### headings, - lists,
 * 1. lists, **bold**, [links](url) and paragraphs. Renders React elements
 * only (no raw HTML), so admin content can't inject scripts.
 */
function inline(text: string, keyBase: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return parts.map((part, i) => {
    const key = `${keyBase}-${i}`;
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={key}>{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link && /^(https?:\/\/|\/|mailto:|tel:)/.test(link[2])) {
      return (
        <a key={key} href={link[2]} className="font-semibold text-brand underline-offset-2 hover:underline">
          {link[1]}
        </a>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function Markdown({ source }: { source: string }) {
  const blocks = source.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-5 text-[15px] leading-7 text-ink-soft">
      {blocks.map((block, i) => {
        const key = `b${i}`;
        if (block.startsWith("### ")) return <h3 key={key} className="pt-2 font-display text-lg font-bold text-ink">{inline(block.slice(4), key)}</h3>;
        if (block.startsWith("## ")) return <h2 key={key} className="pt-3 font-display text-xl font-bold text-ink">{inline(block.slice(3), key)}</h2>;
        const lines = block.split("\n");
        if (lines.every((l) => /^[-*] /.test(l))) {
          return (
            <ul key={key} className="list-disc space-y-1.5 pl-5 marker:text-brand">
              {lines.map((l, j) => <li key={j}>{inline(l.slice(2), `${key}-${j}`)}</li>)}
            </ul>
          );
        }
        if (lines.every((l) => /^\d+\. /.test(l))) {
          return (
            <ol key={key} className="list-decimal space-y-1.5 pl-5 marker:font-bold marker:text-brand">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+\. /, ""), `${key}-${j}`)}</li>)}
            </ol>
          );
        }
        return (
          <p key={key}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l, `${key}-${j}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
