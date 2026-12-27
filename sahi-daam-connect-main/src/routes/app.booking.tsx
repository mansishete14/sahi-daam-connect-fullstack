import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Sparkles, Truck, WifiOff } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { LoadBadge } from "@/components/LoadBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CENTRES,
  CROPS,
  DEMO_TOKEN,
  SLOT_CANDIDATES,
  SLOTS,
  VEHICLES,
  type Centre,
  type CropId,
} from "@/data/demo";
import { recommendSlot } from "@/lib/ai";
import { useStore } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/booking")({
  head: () => ({
    meta: [
      { title: "Smart Slot Booking — SAHI DAAM" },
      {
        name: "description",
        content:
          "Pick your crop, quantity, vehicle and centre — SAHI DAAM recommends the slot with the shortest expected waiting time.",
      },
    ],
  }),
  component: BookingPage,
});

const qtySchema = z.number().finite().min(0.5).max(500);

function BookingPage() {
  const { t, lang } = useI18n();
  const { booking, setBooking, online } = useStore();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [crop, setCrop] = useState<CropId>(booking.crop);
  const [qty, setQty] = useState(String(booking.quantity));
  const [vehicle, setVehicle] = useState(booking.vehicle);
  const [centreId, setCentreId] = useState(booking.centreId);

  const centre = (CENTRES.find((c) => c.id === centreId) ?? CENTRES[0]) as Centre;
  const recommendation = useMemo(
    () => recommendSlot(SLOT_CANDIDATES, centre.loadPct),
    [centre.loadPct],
  );
  const recommendedTime = recommendation?.slot.time ?? DEMO_TOKEN.recommendedSlotTime;
  const recommendedWait = recommendation?.waitMin ?? DEMO_TOKEN.waitMin;
  const recommendedStatus = recommendation?.status ?? "GREEN";

  const confirm = (chosenSlotTime: string, chosenWaitMin: number) => {
    if (!online) {
      toast.error(t("book.offlineDisabled"));
      return;
    }
    const parsedQty = qtySchema.safeParse(Number(qty));
    if (!parsedQty.success) {
      toast.error(t("book.qtyError"));
      setStep(2);
      return;
    }
    setBooking({
      token: DEMO_TOKEN.tokenNumber,
      tokenNo: DEMO_TOKEN.tokenNo,
      crop,
      quantity: parsedQty.data,
      vehicle,
      centreId,
      slotTime: chosenSlotTime,
      date: new Date().toISOString().slice(0, 10),
      waitMin: chosenWaitMin,
    });
    toast.success(t("book.confirmed"));
    navigate({ to: "/app/token" });
  };

  const selectedCrop = CROPS.find((c) => c.id === crop) ?? CROPS[0]!;

  return (
    <div className="space-y-5">
      <SectionTitle title={t("book.title")} subtitle={`${t("book.stepOf")} ${step} / 5`} />

      <div className="flex gap-1.5" aria-hidden>
        {[1, 2, 3, 4, 5].map((s) => (
          <span
            key={s}
            className={cn("h-2 flex-1 rounded-full", s <= step ? "bg-primary" : "bg-muted")}
          />
        ))}
      </div>

      {!online && (
        <div className="flex items-center gap-2 rounded-2xl border border-warning/50 bg-warning/20 p-3 text-xs font-semibold text-warning-foreground">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          <span>{t("book.offlineDisabled")}</span>
        </div>
      )}

      {step === 1 && (
        <Card title={t("book.selectCrop")}>
          <div className="grid grid-cols-2 gap-3">
            {CROPS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={crop === c.id}
                onClick={() => setCrop(c.id)}
                className={cn(
                  "flex min-h-14 items-center gap-2 rounded-2xl border p-3 text-left font-semibold transition-colors",
                  crop === c.id
                    ? "border-primary bg-primary-soft text-foreground"
                    : "border-border bg-card",
                )}
              >
                <span className="text-2xl" aria-hidden>
                  {c.emoji}
                </span>
                <span className="min-w-0 flex-1 truncate">{c.names[lang]}</span>
                {crop === c.id && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
              </button>
            ))}
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title={t("book.quantity")}>
          <div className="flex items-center gap-3">
            <Input
              aria-label={t("book.quantity")}
              value={qty}
              inputMode="decimal"
              onChange={(e) => setQty(e.target.value)}
              className="h-20 rounded-2xl text-center font-display text-4xl font-extrabold"
            />
            <span className="shrink-0 text-lg font-bold text-muted-foreground">
              {t("common.quintals")}
            </span>
          </div>
          <div className="mt-3 flex gap-2">
            {[10, 15, 18, 25].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setQty(String(n))}
                className="min-h-12 flex-1 rounded-2xl border border-border bg-card text-sm font-bold"
              >
                {n}
              </button>
            ))}
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card title={t("book.vehicle")}>
          <div className="space-y-3">
            {VEHICLES.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={vehicle === v.names.en}
                onClick={() => setVehicle(v.names.en)}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors",
                  vehicle === v.names.en
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-card",
                )}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                  <Truck className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-foreground">{v.names[lang]}</span>
                  <span className="block text-xs text-muted-foreground">
                    {v.capacityLabel[lang]}
                  </span>
                </span>
                {vehicle === v.names.en && (
                  <Check className="size-5 shrink-0 text-primary" aria-hidden />
                )}
              </button>
            ))}
          </div>
        </Card>
      )}

      {step === 4 && (
        <Card title={t("book.centre")}>
          <div className="space-y-3">
            {CENTRES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={centreId === c.id}
                onClick={() => setCentreId(c.id)}
                className={cn(
                  "block min-h-14 w-full rounded-2xl border p-4 text-left transition-colors",
                  centreId === c.id ? "border-primary bg-primary-soft" : "border-border bg-card",
                )}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <p className="min-w-0 font-bold leading-snug text-foreground">{c.names[lang]}</p>
                  <LoadBadge load={c.loadStatus} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.distanceKm} {t("common.km")} · {t("centres.queue")} {c.queue} · ~{c.waitMin}{" "}
                  {t("common.minutes")}
                </p>
              </button>
            ))}
          </div>
          <Button
            asChild
            variant="ghost"
            className="mt-3 min-h-12 w-full rounded-2xl font-semibold"
          >
            <Link to="/app/centres">{t("action.findCentre")} →</Link>
          </Button>
        </Card>
      )}

      {step === 5 && (
        <div className="space-y-4">
          <div className="rounded-3xl border-2 border-primary bg-primary-soft/60 p-5">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground">
              <Sparkles className="size-4 text-primary" aria-hidden /> {t("book.aiSlot")}
            </p>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <p className="font-display text-4xl font-extrabold text-foreground">
                {recommendedTime}
              </p>
              <LoadBadge load={recommendedStatus} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <MiniStat
                label={t("book.expectedWait")}
                value={`${recommendedWait} ${t("common.minutes")}`}
              />
              <MiniStat label={t("book.centreLoad")} value={t(`load.${recommendedStatus}`)} />
            </div>
            <p className="mt-3 rounded-2xl bg-card/80 p-3 text-xs leading-relaxed text-muted-foreground">
              {recommendation ? t(recommendation.reasonKey) : t("ai.reason.lowestCrowd")} · ~
              {recommendedWait} {t("common.minutes")}
            </p>
            <Button
              size="lg"
              disabled={!online}
              className="mt-4 min-h-14 w-full rounded-2xl text-base font-bold"
              onClick={() => confirm(recommendedTime, recommendedWait)}
            >
              {t("book.confirm")} <ArrowRight className="size-5" aria-hidden />
            </Button>
          </div>

          <Card title={t("book.alternatives")}>
            <div className="space-y-2">
              {SLOTS.filter((s) => s.time !== recommendedTime).map((s) => (
                <button
                  key={s.time}
                  type="button"
                  disabled={!online}
                  onClick={() => confirm(s.time, s.waitMin)}
                  className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left disabled:opacity-50"
                >
                  <span className="min-w-0">
                    <span className="block font-display text-xl font-bold text-foreground">
                      {s.time}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {t("book.expectedWait")}: {s.waitMin} {t("common.minutes")}
                    </span>
                  </span>
                  <LoadBadge load={s.status} />
                </button>
              ))}
            </div>
          </Card>

          <div className="surface-card p-4 text-sm">
            <p className="font-bold text-foreground">{t("book.summary")}</p>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              <li>
                {t("pay.crop")}: {selectedCrop.emoji} {selectedCrop.names[lang]}
              </li>
              <li>
                {t("pay.quantity")}: {qty} {t("common.quintals")}
              </li>
              <li>
                {t("token.vehicle")}: {vehicle}
              </li>
              <li>
                {t("home.centre")}: {centre.names[lang]}
              </li>
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          size="lg"
          className="min-h-12 rounded-2xl font-bold"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
        >
          <ArrowLeft className="size-4" aria-hidden /> {t("common.back")}
        </Button>
        <Button
          size="lg"
          className="min-h-12 rounded-2xl font-bold"
          disabled={step === 5}
          onClick={() => setStep((s) => Math.min(5, s + 1))}
        >
          {t("common.next")} <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="surface-card p-5">
      <h2 className="pb-4 font-display text-xl font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-display text-lg font-extrabold text-foreground">{value}</p>
    </div>
  );
}
