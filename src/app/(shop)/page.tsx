import Link from "next/link";
import { redirect } from "next/navigation";
import { Hero, type HeroExample } from "@/components/Hero";
import { Icon } from "@/components/Icon";
import { ProductCard } from "@/components/ProductCard";
import { SHOP_CATEGORIES, listProducts, type Product } from "@/lib/catalog";
import { rules } from "@/lib/config";
import { FREQUENCY_LABEL, PAYMENT_OPTIONS, installmentAmount, installmentCount } from "@/lib/payment-options";

export const dynamic = "force-dynamic";

const STEPS = [
  ["Pick your item", "Choose anything in the shop: 30, 60 or 90 days, paid weekly or every two weeks."],
  ["Pay a 20% deposit", "By MoMo or card, or cash at the shop. Your price is locked from today."],
  ["Pay small small", "Pay each week or two — or more, any time. We text your balance after every payment."],
  ["Collect it", "Fully paid? Bring your reference to our shop and take it home."],
] as const;

/** The hero's example plan: a fridge reads best, else the dearest appliance, else anything. */
function heroExample(all: Product[]): HeroExample | null {
  const inStock = all.filter((p) => p.stock_qty > 0);
  const pick =
    inStock.find((p) => /fridge/i.test(p.name)) ??
    inStock.filter((p) => p.category === "appliances").sort((a, b) => b.price - a.price)[0] ??
    inStock[0];
  if (!pick) return null;
  // Example terms: 60 days, paid every 2 weeks — a deposit today, then 4 payments.
  const days = 60;
  const every = "biweekly" as const;
  const deposit = PAYMENT_OPTIONS.layaway.minFirstPayment(pick.price);
  const n = installmentCount(days, every);
  const now = Date.now();
  const labels = [
    "Today",
    ...Array.from({ length: n }, (_, i) =>
      new Date(now + (i + 1) * rules.frequencies[every] * 86_400_000).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    ),
  ];
  return {
    name: pick.name,
    price: pick.price,
    deposit,
    installment: installmentAmount(pick.price, deposit, days, every),
    every: FREQUENCY_LABEL[every].every,
    href: `/products/${pick.slug}`,
    labels,
  };
}

/**
 * A category's thumbnail: a few of its products grouped on the warm photo tile,
 * with a soft light behind them. `zoom` makes the products lean in on hover.
 */
function CategoryThumb({ id, className = "", zoom = false }: { id: string; className?: string; zoom?: boolean }) {
  return (
    <span
      className={`relative block overflow-hidden bg-tile bg-[radial-gradient(ellipse_70%_60%_at_50%_42%,rgba(255,255,255,0.75),transparent_70%)] ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small static WebP, already sized */}
      <img
        src={`/categories/${id}.webp`}
        alt=""
        width={800}
        height={600}
        loading="lazy"
        decoding="async"
        className={`absolute inset-0 h-full w-full object-contain ${
          zoom ? "transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none" : ""
        }`}
      />
    </span>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string; all?: string }>;
}) {
  // Old links (/?category=…, /?q=…) now live on the Category & search page.
  const { category, q, all: seeAll } = await searchParams;
  if (category || q || seeAll) {
    const p = new URLSearchParams();
    if (category) p.set("category", category);
    if (q) p.set("q", q);
    redirect(`/shop${p.size ? `?${p}` : ""}`);
  }

  const all = await listProducts();
  const inStock = all.filter((p) => p.stock_qty > 0);
  const featured = SHOP_CATEGORIES.map((c) => inStock.find((p) => p.category === c.id)).filter(Boolean) as Product[];
  const countIn = (category: string) => all.filter((p) => p.category === category).length;

  return (
    <main>
      <Hero example={heroExample(all)} />

      {/* Shop by category: a list with small thumbnails on phones, photo tiles on larger screens.
          Thumbnails are real products from each category (public/categories, made by scripts/category-thumbnails.py). */}
      <section className="mx-auto max-w-7xl px-5 pb-8 md:px-8 xl:px-16 md:pb-16">
        <h2 className="text-[22px] font-extrabold tracking-tight md:text-[26px]">Shop by category</h2>
        <nav className="mt-2 flex flex-col md:hidden">
          {SHOP_CATEGORIES.map((c) => (
            <Link
              key={c.id}
              href={`/shop?category=${c.id}`}
              className="flex min-h-[64px] items-center gap-3.5 border-b border-line py-2 text-base font-medium"
            >
              <CategoryThumb id={c.id} className="h-12 w-16 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1">{c.label}</span>
              <span className="shrink-0 text-sm text-stone-500">{countIn(c.id)} →</span>
            </Link>
          ))}
        </nav>
        <div className="mt-5 hidden grid-cols-4 gap-5 md:grid">
          {SHOP_CATEGORIES.map((c) => (
            <Link
              key={c.id}
              href={`/shop?category=${c.id}`}
              className="group flex flex-col gap-3.5 rounded-[18px] border border-line bg-white p-3 transition hover:border-stone-300 hover:shadow-[0_6px_24px_-12px_rgba(60,42,26,0.25)]"
            >
              <CategoryThumb id={c.id} className="aspect-[4/3] rounded-xl" zoom />
              <span className="flex items-center justify-between gap-2 px-1 pb-1">
                <span className="text-[17px] font-semibold leading-snug">{c.label}</span>
                <span className="shrink-0 text-sm text-stone-500 transition group-hover:text-brand">
                  {countIn(c.id)} items →
                </span>
              </span>
            </Link>
          ))}
          {/* Fills the last spot in the grid */}
          <Link
            href="/shop"
            className="group flex flex-col justify-between gap-6 rounded-[18px] bg-ink p-6 text-white transition hover:bg-stone-800"
          >
            <span className="font-display text-[26px] font-extrabold leading-[1.1] tracking-tight">
              Everything
              <br />
              in the shop
            </span>
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm text-stone-300">See all {all.length} items</span>
              <span className="text-xl text-accent transition group-hover:translate-x-1" aria-hidden>
                →
              </span>
            </span>
          </Link>
        </div>
      </section>

      {/* In the shop now */}
      <section id="shop" className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-8 md:px-8 xl:px-16 md:pb-[72px]">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[22px] font-extrabold tracking-tight md:text-[26px]">In the shop now</h2>
          <Link href="/shop" className="text-sm font-semibold hover:text-brand md:text-[15px]">
            <span className="md:hidden">See all</span>
            <span className="hidden md:inline">See all products →</span>
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-3.5 gap-y-5 md:mt-5 md:grid-cols-4 md:gap-6">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-24 px-5 md:px-8 xl:px-16">
        <div className="rounded-2xl bg-ink px-5 py-6 text-white md:rounded-3xl md:p-12">
          <h2 className="text-[22px] font-extrabold tracking-tight md:text-[34px]">How small small works</h2>
          <ol className="mt-5 flex flex-col gap-4 md:mt-8 md:grid md:grid-cols-4 md:gap-8">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex gap-3.5 md:flex-col md:gap-2.5 md:border-t md:border-white/15 md:pt-[18px]">
                <span className="w-5 shrink-0 font-display text-xl font-extrabold text-accent md:text-[28px]">{i + 1}</span>
                <span>
                  <span className="hidden text-[17px] font-semibold md:block">{title}</span>
                  <span className="text-[15px] leading-relaxed text-stone-300 md:mt-2.5 md:block">
                    <span className="font-semibold text-white md:hidden">{title}. </span>
                    {body}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Visit the shop */}
      <section className="mx-auto grid max-w-7xl items-center gap-6 px-5 pt-8 md:grid-cols-2 md:gap-12 md:px-8 xl:px-16 md:pt-[72px]">
        <div className="hidden aspect-video items-center justify-center rounded-[20px] bg-tile text-stone-400 md:flex">
          <Icon name="store" className="h-16 w-16" />
        </div>
        <div className="flex flex-col gap-2 md:gap-3.5">
          <h2 className="text-[22px] font-extrabold tracking-tight md:text-[34px]">Visit the shop</h2>
          <p className="text-[15px] leading-relaxed text-stone-600 md:text-[17px]">
            See any item before you start a plan, and collect it here when it&apos;s paid. Behind Accra Brewery, Graphic
            Road, Accra.
          </p>
          <Link href="/contact" className="mt-1 text-[15px] font-semibold underline underline-offset-4 hover:text-brand md:text-base">
            Directions and opening hours →
          </Link>
        </div>
      </section>
    </main>
  );
}
