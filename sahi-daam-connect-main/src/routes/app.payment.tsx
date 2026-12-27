import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Banknote, Check, Loader2 } from "lucide-react";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { Progress } from "@/components/ui/progress";
import { CROPS, cropPriceFor } from "@/data/demo";
import { formatDate, formatInr } from "@/i18n";
import { useStore } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/payment")({
  head: () => ({
    meta: [
      { title: "Procurement & Payment Tracking — SAHI DAAM" },
      {
        name: "description",
        content:
          "Track every stage from crop delivery and weight verification to payment generation and bank transfer.",
      },
    ],
  }),
  component: PaymentPage,
});

function PaymentPage() {
  const { t, lang } = useI18n();
  const { booking } = useStore();
  const crop = CROPS.find((c) => c.id === booking.crop) ?? CROPS[0]!;
  const rate = cropPriceFor(booking.crop);
  const total = rate * booking.quantity;
  const expectedCredit = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);

  const steps = [
    { label: t("pay.step1"), done: true },
    { label: t("pay.step2"), done: true },
    { label: t("pay.step3"), done: true },
    { label: t("pay.step4"), done: true },
    { label: t("pay.step5"), done: true },
    { label: t("pay.step6"), done: false },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="space-y-5">
      <SectionTitle title={t("pay.title")} subtitle={`${booking.tokenNo} · ${t("common.demo")}`} />

      <section className="surface-card field-grain p-5">
        <div className="grid grid-cols-2 gap-4">
          <Item label={t("pay.crop")} value={`${crop.emoji} ${crop.names[lang]}`} />
          <Item label={t("pay.quantity")} value={`${booking.quantity} ${t("common.quintals")}`} />
          <Item label={t("pay.rate")} value={`${formatInr(rate)} ${t("prices.perQuintal")}`} />
          <Item label={t("pay.status")} value={t("pay.processing")} tone="warning" />
        </div>
        <div className="mt-4 rounded-2xl bg-primary p-4 text-primary-foreground">
          <p className="text-xs font-bold uppercase tracking-wide opacity-95">{t("pay.total")}</p>
          <p className="font-display text-4xl font-extrabold">{formatInr(total)}</p>
          <p className="mt-1 text-xs opacity-95">
            {t("pay.expectedCredit")}: {formatDate(expectedCredit, lang)}
          </p>
        </div>
        <div className="mt-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pb-2">
            <p className="text-sm font-semibold text-muted-foreground">{t("pay.progress")}</p>
            <p className="shrink-0 font-display text-lg font-extrabold text-primary">{pct}%</p>
          </div>
          <Progress value={pct} className="h-3 rounded-full" />
        </div>
      </section>

      <div className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/20 p-4 text-sm text-warning-foreground">
        <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="font-medium">{t("pay.delayNotice")}</p>
      </div>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 pb-4 font-display text-lg font-bold text-foreground">
          <Banknote className="size-5 text-primary" aria-hidden /> {t("pay.timeline")}
        </h2>
        <ol className="relative space-y-4 pl-8">
          <span className="absolute left-3 top-2 bottom-2 w-0.5 bg-border" aria-hidden />
          {steps.map((s) => (
            <li key={s.label} className="relative">
              <span
                className={cn(
                  "absolute -left-[1.4rem] top-0 grid size-6 place-items-center rounded-full border-2 border-card",
                  s.done
                    ? "bg-success text-success-foreground"
                    : "bg-warning text-warning-foreground",
                )}
                aria-hidden
              >
                {s.done ? (
                  <Check className="size-3.5" />
                ) : (
                  <Loader2 className="size-3.5 animate-spin" />
                )}
              </span>
              <p className="font-bold leading-6 text-foreground">{s.label}</p>
              <p className="text-xs text-muted-foreground">
                {s.done ? t("pay.completed") : t("pay.processing")}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Item({ label, value, tone }: { label: string; value: string; tone?: "warning" }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          "truncate font-display text-lg font-bold",
          tone === "warning" ? "text-warning-foreground" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}
