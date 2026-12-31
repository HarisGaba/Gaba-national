import { getImageProps } from "next/image";
import { canOptimize } from "./SmartImage";

/** Optimized srcset for one picture, or the plain URL when it can't be optimized. */
function source(src: string, alt: string, width: number, height: number) {
  if (!canOptimize(src)) return { srcSet: src, src };
  const { props } = getImageProps({ src, alt, width, height, sizes: "100vw" });
  return { srcSet: props.srcSet, src: props.src };
}

/** Banner with separate phone and desktop artwork, both resized for the screen. */
export function ArtDirectedImage({
  desktop,
  mobile,
  alt,
  width,
  height,
  breakpoint,
  className,
  priority = false,
}: {
  desktop: string;
  mobile?: string;
  alt: string;
  width: number;
  height: number;
  /** Widest screen (px) that gets the mobile picture */
  breakpoint: number;
  className?: string;
  priority?: boolean;
}) {
  const main = source(desktop, alt, width, height);
  const small = mobile ? source(mobile, alt, 900, 600) : null;
  return (
    <picture>
      {small && <source media={`(max-width: ${breakpoint}px)`} srcSet={small.srcSet} sizes="100vw" />}
      <img
        src={main.src}
        srcSet={main.srcSet}
        sizes="100vw"
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className={className}
      />
    </picture>
  );
}
