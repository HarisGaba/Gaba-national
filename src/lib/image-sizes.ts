/**
 * Recommended image sizes for every upload slot in the admin.
 * The admin shows these next to each upload button and warns when an uploaded
 * picture has a different shape or is too small to look sharp.
 */
export interface ImageSpec {
  /** Recommended width × height in pixels */
  w: number;
  h: number;
  /** Guidance shown after the recommended size */
  hint: string;
  /** Tailwind aspect class for the preview box */
  aspect: string;
  /** Skip the shape check (free-form images) */
  anyShape?: boolean;
}

export const IMAGE_SIZES = {
  product: {
    w: 1000,
    h: 1000,
    hint: "Square (1:1). White or transparent background, product centred and filling about 85% of the frame. JPG, PNG or WebP, max 8 MB.",
    aspect: "aspect-square",
  },
  heroDesktop: {
    w: 1600,
    h: 500,
    hint: "Wide (16:5). Keep text inside the middle 1200 px. JPG or WebP under 500 KB loads fastest.",
    aspect: "aspect-[16/5]",
  },
  heroMobile: {
    w: 900,
    h: 600,
    hint: "Landscape (3:2). Optional: phones use the desktop banner when empty.",
    aspect: "aspect-[3/2]",
  },
  featureBanner: {
    w: 725,
    h: 800,
    hint: "Portrait. Shown beside Featured Products.",
    aspect: "aspect-[725/800]",
  },
  promoBanner: {
    w: 1600,
    h: 400,
    hint: "Wide (4:1).",
    aspect: "aspect-[4/1]",
  },
  promoBannerMobile: {
    w: 900,
    h: 600,
    hint: "Landscape (3:2). Optional.",
    aspect: "aspect-[3/2]",
  },
  category: {
    w: 600,
    h: 600,
    hint: "Square (1:1), product on a white or transparent background. Optional: without it a product photo or the category icon is used.",
    aspect: "aspect-square",
  },
  logo: {
    w: 600,
    h: 144,
    hint: "Transparent PNG, shown at about 300 × 72.",
    aspect: "aspect-[600/144]",
  },
  brandLogo: {
    w: 400,
    h: 160,
    hint: "Transparent PNG (5:2). Optional: without it the brand name is shown in its colour.",
    aspect: "aspect-[5/2]",
  },
  blogCover: {
    w: 1200,
    h: 675,
    hint: "Landscape (16:9).",
    aspect: "aspect-video",
  },
  pageHero: {
    w: 1920,
    h: 600,
    hint: "Wide background. Text is shown on top with a dark overlay.",
    aspect: "aspect-[16/5]",
  },
  imageText: {
    w: 1200,
    h: 900,
    hint: "Landscape (4:3).",
    aspect: "aspect-[4/3]",
  },
  contentImage: {
    w: 1200,
    h: 800,
    hint: "At least 1200 px wide; any shape works.",
    aspect: "aspect-video",
    anyShape: true,
  },
  customerPhoto: {
    w: 900,
    h: 1200,
    hint: "Portrait (3:4): the customer with their product.",
    aspect: "aspect-[3/4]",
  },
} satisfies Record<string, ImageSpec>;

export type ImageSizeKey = keyof typeof IMAGE_SIZES;

/** Reads an image file's pixel size in the browser. */
export async function readImageSize(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

/** A warning when the picture's shape or size doesn't match the slot, else null. */
export function sizeWarning(spec: ImageSpec, size: { width: number; height: number } | null): string | null {
  if (!size) return null;
  const want = spec.w / spec.h;
  const got = size.width / size.height;
  const problems: string[] = [];
  if (!spec.anyShape && Math.abs(got - want) / want > 0.08) problems.push("a different shape, so it will be cropped or padded");
  if (size.width < spec.w * 0.7) problems.push("smaller than recommended, so it may look blurry");
  if (!problems.length) return null;
  return `This image is ${size.width} × ${size.height} px: ${problems.join(" and ")}. Recommended: ${spec.w} × ${spec.h} px.`;
}
