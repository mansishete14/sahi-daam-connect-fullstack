import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Info, PackageSearch } from "lucide-react";
import { useState } from "react";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { STORE_CATEGORIES, STORE_PRODUCTS } from "@/data/demo";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/store")({
  head: () => ({
    meta: [
      { title: "Government Agricultural Store — SAHI DAAM" },
      {
        name: "description",
        content:
          "Informational catalogue of government-approved seeds, fertilizers, tools and soil testing services.",
      },
    ],
  }),
  component: StorePage,
});

function StorePage() {
  const { t } = useI18n();
  const [cat, setCat] = useState<string>("All");
  const cats = ["All", ...STORE_CATEGORIES];
  const items = STORE_PRODUCTS.filter((p) => cat === "All" || p.category === cat);

  const labelFor = (c: string) => {
    if (c === "All") return t("store.all");
    if (c === "Seeds") return t("store.catSeeds");
    if (c === "Fertilizers") return t("store.catFertilizers");
    if (c === "Tools") return t("store.catTools");
    if (c === "Soil Testing") return t("store.catSoil");
    return c;
  };

  return (
    <div className="space-y-5">
      <SectionTitle title={t("store.title")} subtitle={t("store.subtitle")} />

      <div className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/20 p-3 text-xs font-medium text-warning-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>{t("store.disclaimer")}</p>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={cat === c}
            onClick={() => setCat(c)}
            className={cn(
              "min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm font-bold transition-colors",
              cat === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            {labelFor(c)}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {items.map((p) => (
          <article key={p.name} className="surface-card p-4">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                <PackageSearch className="size-6" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-display text-base font-bold leading-snug text-foreground">
                  {p.name}
                </p>
                <p className="text-xs font-semibold text-muted-foreground">
                  {labelFor(p.category)}
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{p.info}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {p.crops.map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-secondary-foreground"
                >
                  {c}
                </span>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <span className="min-w-0 truncate text-xs font-bold text-foreground">
                {p.availability}
              </span>
              <span className="flex shrink-0 items-center gap-1 rounded-full border border-primary/25 bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-foreground">
                <BadgeCheck className="size-3.5 text-primary" aria-hidden /> {p.verified}
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
