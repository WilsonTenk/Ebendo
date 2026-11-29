import type { Product } from "./catalog";
import { CATALOG } from "./catalog-data";

/**
 * Products shown when Supabase isn't configured (local design work).
 * This is the client's real catalog, the same 60 items migration 0006 loads.
 */
export const DEMO_PRODUCTS: Product[] = CATALOG.map((item, i) => ({
  id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  name: item.name,
  slug: item.slug,
  category: item.category,
  description: null,
  price: item.price,
  image_url: item.image,
  images: [item.image],
  stock_qty: item.stock,
  active: true,
  sku: item.sku,
  brand: item.brand,
  specs: item.specs,
  warranty: item.warranty,
  reservation_eligible: item.eligible,
}));
