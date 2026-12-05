import fs from "node:fs/promises";
import path from "node:path";
import { UPLOADS_DIR, StoreError } from "@/lib/store";
import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { slugify } from "@/lib/utils";

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

/** POST multipart/form-data with a "file" field → { url } served from /uploads/... */
export async function POST(req: Request) {
  return handle(async () => {
    await requireApi(["products", "categories", "hero_promo", "blogs_faqs", "page_builder", "site_settings"]);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new StoreError("No file received");
    const ext = TYPES[file.type];
    if (!ext) throw new StoreError("Only JPG, PNG, WebP, GIF or AVIF images can be uploaded");
    if (file.size > MAX_BYTES) throw new StoreError("Image is larger than 8 MB");

    const month = new Date().toISOString().slice(0, 7);
    const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "image";
    const name = `${base}-${Date.now().toString(36)}${ext}`;
    const dir = path.join(UPLOADS_DIR, month);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
    return { url: `/uploads/${month}/${name}` };
  });
}
