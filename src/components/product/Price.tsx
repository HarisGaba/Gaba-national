import { cn, discountPercent, formatPrice } from "@/lib/utils";

export function Price({
  price,
  compareAtPrice,
  size = "md",
  className,
}: {
  price: number;
  compareAtPrice?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const off = discountPercent(price, compareAtPrice);
  if (!(price > 0)) {
    return <div className={cn("flex text-sm font-semibold text-ink-soft", className)}>Price on request</div>;
  }
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn("font-bold text-brand", size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-[15px]")}>{formatPrice(price)}</span>
      {off !== null && (
        <>
          <span className={cn("text-muted line-through", size === "lg" ? "text-base" : "text-xs")}>{formatPrice(compareAtPrice!)}</span>
          {size === "lg" && <span className="rounded bg-brand/10 px-1.5 py-0.5 text-xs font-bold text-brand">Save {off}%</span>}
        </>
      )}
    </div>
  );
}
