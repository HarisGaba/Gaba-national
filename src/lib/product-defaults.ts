import type { Product } from "@/types/catalog";

/** Empty product used by the "Add product" screen (server-safe). */
export function blankProduct(): Product {
  return {
    id: "",
    handle: "",
    title: "",
    model: "",
    vendor: "Gaba National",
    productType: null,
    categories: [],
    price: 0,
    compareAtPrice: null,
    images: [],
    description: "",
    specs: [],
    swatches: [],
    options: [],
    variants: [],
    tags: [],
    available: true,
    flags: {},
    status: "active",
    createdAt: null,
  };
}
