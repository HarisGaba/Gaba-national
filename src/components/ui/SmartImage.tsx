import Image from "next/image";

/** Pictures the image optimizer can resize: files on this site, except formats it doesn't handle. */
export const canOptimize = (src: string) => src.startsWith("/") && !src.startsWith("//") && !/\.(svg|gif)(\?|$)/i.test(src);

/**
 * next/image for the shop's own pictures (resized, WebP, lazy, no layout shift).
 * Pictures an admin links from another website fall back to a plain <img>.
 * `sizes` says how wide the picture is shown, so phones download small files.
 */
export function SmartImage({
  src,
  alt,
  sizes,
  width = 800,
  height = 800,
  className,
  priority = false,
  onError,
}: {
  src: string;
  alt: string;
  sizes: string;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  onError?: () => void;
}) {
  if (!canOptimize(src)) {
    return <img src={src} alt={alt} width={width} height={height} loading={priority ? "eager" : "lazy"} decoding="async" className={className} onError={onError} />;
  }
  return <Image src={src} alt={alt} width={width} height={height} sizes={sizes} priority={priority} className={className} onError={onError} />;
}
