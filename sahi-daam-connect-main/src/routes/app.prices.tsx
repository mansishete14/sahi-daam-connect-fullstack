import { createFileRoute } from "@tanstack/react-router";
import { Info, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CROP_PRICES,
  CROPS,
  DISTRICTS,
  DISTRICT_NAMES,
  PRICE_TREND,
  type CropId,
} from "@/data/demo";
import { formatInr } from "@/i18n";
import { sahiApi } from "@/lib/api-client";
import { isApiMode } from "@/lib/data-mode";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/prices")({
  head: () => ({
    meta: [
      { title: "Today's Crop Prices — SAHI DAAM" },
      {
        name: "description",
        content:
          "Compare demo market rates for soybean, rice, cotton, wheat, tur and gram across Maharashtra districts and markets.",
      },
    ],
  }),
  component: PricesPage,
});

function PricesPage() {
  const { t, lang } = useI18n();
  const [crop, setCrop] = useState("all");
  const [district, setDistrict] = useState("all");
  const [market, setMarket] = useState("all");
  const [trendCrop, setTrendCrop] = useState<CropId>("soybean");
  const [priceRows, setPriceRows] = useState(CROP_PRICES);
  const [trendData, setTrendData] = useState(PRICE_TREND[trendCrop]);

  useEffect(() => {
    if (!isApiMode) return;
    let active = true;
    sahiApi.prices
      .list()
      .then((res) => {
        if (!active || res.prices.length === 0) return;
        setPriceRows(
          res.prices.map((p) => ({
            crop: p.crop as CropId,
            name: p.name,
            min: p.min,
            max: p.max,
            modal: p.modal,
            price: p.price,
            change: p.change,
            market: p.market,
            district: p.district as (typeof DISTRICTS)[number],
          })),
        );
      })
      .catch(() => {
        /* fallback silently to demo dataset */
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setTrendData(PRICE_TREND[trendCrop]);
    if (!isApiMode) return;
    let active = true;
    sahiApi.prices
      .trend(trendCrop)
      .then((res) => {
        if (active && res.trend.length > 0) setTrendData(res.trend);
      })
      .catch(() => {
        /* fallback silently to demo trend */
      });
    return () => {
      active = false;
    };
  }, [trendCrop]);

  const markets = Array.from(new Set(priceRows.map((p) => p.market)));
  const rows = priceRows.filter(
    (p) =>
      (crop === "all" || p.crop === crop) &&
      (district === "all" || p.district === district) &&
      (market === "all" || p.market === market),
  );
  const selectedCropMeta = CROPS.find((c) => c.id === trendCrop) ?? CROPS[0]!;

  return (
    <div className="space-y-5">
      <SectionTitle title={t("prices.title")} subtitle={t("prices.demo")} />

      <div className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/20 p-3 text-xs font-semibold text-warning-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>{t("demo.marketData")}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Filter value={crop} onChange={setCrop} label={t("pay.crop")}>
          <SelectItem value="all">{t("prices.allCrops")}</SelectItem>
          {CROPS.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.names[lang]}
            </SelectItem>
          ))}
        </Filter>
        <Filter value={district} onChange={setDistrict} label={t("reg.district")}>
          <SelectItem value="all">{t("prices.allDistricts")}</SelectItem>
          {DISTRICTS.map((d) => (
            <SelectItem key={d} value={d}>
              {DISTRICT_NAMES[d][lang]}
            </SelectItem>
          ))}
        </Filter>
        <Filter value={market} onChange={setMarket} label={t("prices.allMarkets")}>
          <SelectItem value="all">{t("prices.allMarkets")}</SelectItem>
          {markets.map((m) => (
            <SelectItem key={m} value={m}>
              {m}
            </SelectItem>
          ))}
        </Filter>
      </div>

      {rows.length === 0 ? (
        <div className="surface-card p-8 text-center text-sm text-muted-foreground">
          {t("prices.empty")}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((p) => {
            const meta = CROPS.find((c) => c.id === p.crop) ?? CROPS[0]!;
            const up = p.change >= 0;
            const active = trendCrop === p.crop;
            return (
              <button
                key={p.crop}
                type="button"
                aria-pressed={active}
                onClick={() => setTrendCrop(p.crop)}
                className={cn(
                  "surface-card grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left transition-colors",
                  active && "border-primary bg-primary-soft/30",
                )}
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-2xl">
                  {meta.emoji}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-lg font-bold text-foreground">
                    {meta.names[lang]}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{p.market}</span>
                  <span className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>
                      {t("prices.min")} {formatInr(p.min)}
                    </span>
                    <span>·</span>
                    <span>
                      {t("prices.max")} {formatInr(p.max)}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-lg font-extrabold text-foreground">
                    {formatInr(p.modal)}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center justify-end gap-0.5 text-xs font-bold",
                      up ? "text-primary" : "text-destructive",
                    )}
                  >
                    {up ? (
                      <TrendingUp className="size-3.5" aria-hidden />
                    ) : (
                      <TrendingDown className="size-3.5" aria-hidden />
                    )}
                    {up ? "+" : ""}
                    {p.change}%
                  </span>
                  <div className="mt-1 h-7 w-16">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={PRICE_TREND[p.crop]}>
                        <Line
                          type="monotone"
                          dataKey="price"
                          stroke={up ? "#5aa469" : "#b91c1c"}
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <section className="surface-card p-5">
        <div className="flex items-center justify-between gap-2 pb-3">
          <h2 className="font-display text-lg font-bold text-foreground">
            {t("prices.trend")} — {selectedCropMeta.names[lang]}
          </h2>
          <span className="rounded-full bg-warning/20 px-2 py-0.5 text-[10px] font-bold text-warning-foreground">
            {t("common.demo")}
          </span>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} width={50} />
              <Tooltip formatter={(value: number) => [formatInr(value), t("prices.modal")]} />
              <Area
                type="monotone"
                dataKey="price"
                stroke="#5aa469"
                fill="#5aa469"
                fillOpacity={0.2}
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

function Filter({
  value,
  onChange,
  label,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="min-h-11 rounded-2xl text-xs font-semibold">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  );
}
