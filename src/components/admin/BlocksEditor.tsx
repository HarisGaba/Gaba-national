"use client";

import type { ContentBlock } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { ImageField, move, ReorderButtons, Select, TextInput, Toggle } from "./ui";

const BLOCK_LABEL: Record<ContentBlock["type"], { label: string; icon: string }> = {
  heading: { label: "Heading", icon: "edit" },
  paragraph: { label: "Paragraph", icon: "book" },
  list: { label: "Bullet list", icon: "layers" },
  image: { label: "Image", icon: "image" },
  callout: { label: "Callout box", icon: "alert" },
  button: { label: "Button", icon: "arrow" },
  divider: { label: "Divider", icon: "minus" },
};

function blankBlock(type: ContentBlock["type"]): ContentBlock {
  const id = `blk-${Math.random().toString(36).slice(2, 10)}`;
  switch (type) {
    case "heading":
      return { id, type, text: "", level: 2 };
    case "list":
      return { id, type, items: [""], ordered: false };
    case "image":
      return { id, type, src: "", alt: "", caption: "" };
    case "callout":
      return { id, type, text: "", tone: "info" };
    case "button":
      return { id, type, text: "Shop now", href: "/shop" };
    default:
      return { id, type, text: "" };
  }
}

/**
 * Simple rich-content editor: a list of blocks (heading, paragraph, list, image,
 * callout, button, divider) that can be added, reordered and removed. Text fields
 * accept **bold**, *italic* and [link](/url).
 */
export function BlocksEditor({ blocks, onChange, label = "Content" }: { blocks: ContentBlock[]; onChange: (blocks: ContentBlock[]) => void; label?: string }) {
  const update = (i: number, patch: Partial<ContentBlock>) => onChange(blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const remove = (i: number) => onChange(blocks.filter((_, j) => j !== i));

  return (
    <div>
      <span className="field-label">{label}</span>
      {blocks.length === 0 && <p className="mb-2 rounded-md border border-dashed border-line px-3 py-4 text-center text-sm text-muted">No content yet. Add a block below.</p>}
      <ol className="space-y-2" aria-label={`${label} blocks`}>
        {blocks.map((b, i) => (
          <li key={b.id} data-block={b.type} className="rounded-lg border border-line bg-white p-3">
            <div className="mb-2 flex items-center gap-2">
              <Icon name={BLOCK_LABEL[b.type].icon} size={15} className="text-brand" />
              <span className="flex-1 text-xs font-bold uppercase tracking-wide text-ink-soft">{BLOCK_LABEL[b.type].label}</span>
              <ReorderButtons index={i} length={blocks.length} onMove={(from, to) => onChange(move(blocks, from, to))} />
              <button type="button" onClick={() => remove(i)} className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove block">
                <Icon name="trash" size={14} />
              </button>
            </div>
            <BlockFields block={b} set={(patch) => update(i, patch)} />
          </li>
        ))}
      </ol>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(Object.keys(BLOCK_LABEL) as ContentBlock["type"][]).map((t) => (
          <button key={t} type="button" onClick={() => onChange([...blocks, blankBlock(t)])} className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-ink-soft hover:border-brand hover:text-brand">
            <Icon name="plus" size={12} /> {BLOCK_LABEL[t].label}
          </button>
        ))}
      </div>
      <p className="field-hint">Formatting in text: **bold**, *italic*, [link text](/shop). Empty headings, paragraphs and images without a picture are dropped on save.</p>
    </div>
  );
}

function BlockFields({ block: b, set }: { block: ContentBlock; set: (patch: Partial<ContentBlock>) => void }) {
  switch (b.type) {
    case "heading":
      return (
        <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
          <input value={b.text ?? ""} onChange={(e) => set({ text: e.target.value })} className="field-input font-semibold" placeholder="Heading text" aria-label="Heading text" />
          <select value={b.level ?? 2} onChange={(e) => set({ level: Number(e.target.value) === 3 ? 3 : 2 })} className="field-input" aria-label="Heading size">
            <option value={2}>Large</option>
            <option value={3}>Small</option>
          </select>
        </div>
      );
    case "paragraph":
      return <textarea rows={4} value={b.text ?? ""} onChange={(e) => set({ text: e.target.value })} className="field-input" placeholder="Write a paragraph…" aria-label="Paragraph text" />;
    case "list":
      return (
        <div className="space-y-2">
          <textarea rows={4} value={(b.items ?? []).join("\n")} onChange={(e) => set({ items: e.target.value.split("\n") })} className="field-input" placeholder="One item per line" aria-label="List items, one per line" />
          <Toggle label="Numbered list" checked={Boolean(b.ordered)} onChange={(v) => set({ ordered: v })} />
        </div>
      );
    case "image":
      return (
        <div className="space-y-2">
          <ImageField label="Picture" value={b.src} onChange={(v) => set({ src: v })} size="contentImage" />
          <div className="grid gap-2 sm:grid-cols-2">
            <TextInput label="Alt text" value={b.alt} onChange={(v) => set({ alt: v })} />
            <TextInput label="Caption" value={b.caption} onChange={(v) => set({ caption: v })} />
          </div>
        </div>
      );
    case "callout":
      return (
        <div className="space-y-2">
          <textarea rows={3} value={b.text ?? ""} onChange={(e) => set({ text: e.target.value })} className="field-input" aria-label="Callout text" />
          <Select label="Style" value={b.tone ?? "info"} onChange={(tone) => set({ tone })} options={[{ value: "info", label: "Info (blue)" }, { value: "success", label: "Success (green)" }, { value: "warning", label: "Warning (amber)" }]} />
        </div>
      );
    case "button":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <TextInput label="Button text" value={b.text} onChange={(v) => set({ text: v })} />
          <TextInput label="Link" value={b.href} onChange={(v) => set({ href: v })} placeholder="/shop" />
        </div>
      );
    default:
      return <hr className="border-line" />;
  }
}
