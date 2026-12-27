import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, Clock, MapPin, Users, Wrench } from "lucide-react";
import { toast } from "sonner";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { LoadBadge } from "@/components/LoadBadge";
import { Button } from "@/components/ui/button";
import { CENTRES, type Centre } from "@/data/demo";
import { reroutePlan } from "@/lib/ai";
import { useStore } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/app/reroute")({
  head: () => ({
    meta: [
      { title: "Emergency Re-routing — SAHI DAAM" },
      {
        name: "description",
        content:
          "If a procurement centre becomes unavailable, SAHI DAAM instantly suggests the best alternative centre for your token.",
      },
    ],
  }),
  component: ReroutePage,
});

function ReroutePage() {
  const { t, lang } = useI18n();
  const { booking, rerouteToCentre, rerouted, triggerOverloadAlert, online } = useStore();
  const navigate = useNavigate();

  const overloaded = CENTRES[0] as Centre;
  const plan = reroutePlan(overloaded, CENTRES, 12);
  const alt = (CENTRES.find((c) => c.id === plan.targetCentre?.id) ?? CENTRES[1]) as Centre;

  return (
    <div className="space-y-5">
      <SectionTitle title={t("reroute.title")} subtitle={t("reroute.subtitle")} />

      <section className="overflow-hidden rounded-3xl border border-destructive/35 bg-card shadow-card">
        <div className="flex items-center gap-3 bg-destructive/10 px-5 py-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-destructive text-destructive-foreground">
            <AlertTriangle className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg font-extrabold leading-snug text-destructive">
              {t("reroute.alertHeading")}
            </p>
            <p className="truncate text-xs text-muted-foreground">{overloaded.names[lang]}</p>
          </div>
        </div>
        <div className="space-y-3 p-5 text-sm">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <Wrench className="size-4 text-muted-foreground" aria-hidden /> {t("reroute.reason")} (
            {overloaded.loadPct}%)
          </p>
          <p className="text-muted-foreground">
            {t("reroute.affected")}:{" "}
            <span className="font-bold text-foreground">{booking.tokenNo}</span> ·{" "}
            {booking.slotTime}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="min-h-10 w-full rounded-2xl font-semibold"
            onClick={() => {
              triggerOverloadAlert();
              toast.info(t("reroute.alertHeading"));
            }}
          >
            {t("reroute.trigger")}
          </Button>
        </div>
      </section>

      <section className="rounded-3xl border-2 border-primary bg-primary-soft/60 p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-foreground">
          {t("reroute.recommended")}
        </p>
        <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <p className="min-w-0 font-display text-xl font-extrabold leading-snug text-foreground">
            {alt.names[lang]}
          </p>
          <LoadBadge load={alt.loadStatus} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Mini
            icon={<MapPin className="size-4" aria-hidden />}
            label={t("centres.distance")}
            value={`${alt.distanceKm} ${t("common.km")}`}
          />
          <Mini
            icon={<Users className="size-4" aria-hidden />}
            label={t("centres.queue")}
            value={String(alt.queue)}
          />
          <Mini
            icon={<Clock className="size-4" aria-hidden />}
            label={t("centres.wait")}
            value={`${plan.projectedWaitMin} ${t("common.minutes")}`}
          />
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {plan.baseWaitMin} + {plan.extraWaitMin} {t("common.minutes")} ({t("reroute.extraWait")})
        </p>

        {rerouted ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-4 rounded-2xl bg-success/12 p-4 text-sm font-bold text-foreground"
          >
            {t("reroute.moved")} {booking.slotTime}.
          </p>
        ) : (
          <Button
            size="lg"
            disabled={!online}
            className="mt-4 min-h-14 w-full rounded-2xl text-base font-bold"
            onClick={() => {
              rerouteToCentre(alt.id, plan.extraWaitMin);
              toast.success(`${t("home.movedTo")} ${alt.names[lang]}`);
              navigate({ to: "/app/token" });
            }}
          >
            {t("reroute.accept")} <ArrowRight className="size-5" aria-hidden />
          </Button>
        )}

        <Button
          asChild
          variant="secondary"
          size="lg"
          className="mt-3 min-h-12 w-full rounded-2xl font-bold"
        >
          <Link to="/app/centres">{t("reroute.viewOthers")}</Link>
        </Button>
      </section>

      <p className="text-center text-xs text-muted-foreground">{t("demo.notice")}</p>
    </div>
  );
}

function Mini({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card p-3 text-center">
      <p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        <span className="text-primary">{icon}</span> {label}
      </p>
      <p className="font-display text-base font-extrabold text-foreground">{value}</p>
    </div>
  );
}
