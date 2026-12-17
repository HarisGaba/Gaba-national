export function formatPrice(value: number): string {
  return `Rs.${Math.round(value).toLocaleString("en-PK")}`;
}

export function discountPercent(price: number, compareAt: number | null | undefined): number | null {
  if (!compareAt || compareAt <= price) return null;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}${rand}`;
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Pull a model code (GN-8324, GNS-2512i T3 H.C, GNW-0319/22…) out of a title. */
export function extractModel(title: string): string | null {
  const m = title.match(/\b(GN[A-Z]{0,3}\s?-?\s?\d[\w/.-]*(?:\s+(?:T3|H\.C|G\.D|GD|DLX|[A-Z]\.[A-Z]))*)/i);
  return m ? m[1].trim().replace(/\s+-\s*|\s*-\s+/, "-") : null;
}

const COLOR_HEX: Record<string, string> = {
  black: "#1d1d1f", white: "#ffffff", silver: "#c0c4c8", golden: "#c9a04a", gold: "#c9a04a",
  blue: "#3b82c4", pink: "#f2a7c3", red: "#d62828", grey: "#8a8a90", gray: "#8a8a90",
  green: "#3c8d5a", brown: "#7b4b2a", maroon: "#7a1f2b", beige: "#e8dcc3", purple: "#7d5ba6",
};

/** Best-effort CSS colour for a variant name like "Black" or "Golden". */
export function colorFor(name: string): string | null {
  return COLOR_HEX[name.trim().toLowerCase()] ?? null;
}

export function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/** wa.me link for a Pakistani number written as 0342-2044157, +92 342… or 92342…; `text` pre-fills the message. */
export function waLink(number: string, text?: string): string {
  let digits = number.replace(/[^0-9]/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** tel: link for a phone number as written on the site. */
export function telLink(number: string): string {
  return `tel:${number.replace(/[^0-9+]/g, "")}`;
}
