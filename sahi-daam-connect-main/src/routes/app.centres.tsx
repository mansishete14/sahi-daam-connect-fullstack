import { createFileRoute } from "@tanstack/react-router";
import { Clock, MapPin, Navigation, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { LoadBadge } from "@/components/LoadBadge";
import { Button } from "@/components/ui/button";
import { CENTRES, DISTRICT_NAMES, type Centre } from "@/data/demo";
import { rankCentres } from "@/lib/ai";
import { useStore } from "@/lib/app-store";
import { mapsUrlFor } from "@/lib/data-mode";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/centres")({
  head: () => ({
    meta: [
      { title: "Find Best Centre — SAHI DAAM" },
      {
        name: "description",
        content:
          "Compare nearby procurement centres by distance, live queue length and expected waiting time, with an AI recommendation.",
      },
    ],
  }),
  component: CentresPage,
});

function CentresPage() {
  const { t, lang } = useI18n();
  const { booking, rerouteToCentre, online } = useStore();
  const ranked = rankCentres(CENTRES);
  const ordered = ranked.map((r) => CENTRES.find((c) => c.id === r.centre.id) as Centre);
  const best = ordered[0]!;

  return (
    <div className="space-y-5">
      <SectionTitle title={t("action.findCentre")} subtitle={t("centres.subtitle")} />

      <div className="rounded-3xl border-2 border-primary bg-primary-soft/60 p-5">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground">
          <Sparkles className="size-4 text-primary" aria-hidden /> {t("centres.aiBest")}
        </p>
        <p className="mt-1 font-display text-xl font-extrabold leading-snug text-foreground">
          {best.names[lang]}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Mini label={t("centres.distance")} value={`${best.distanceKm} ${t("common.km")}`} />
          <Mini label={t("centres.queue")} value={String(best.queue)} />
          <Mini label={t("centres.wait")} value={`${best.waitMin} ${t("common.minutes")}`} />
        </div>
        <p className="mt-3 rounded-2xl bg-card/80 p-3 text-xs text-muted-foreground">
          {t("centres.reason")}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            size="lg"
            disabled={!online}
            className="min-h-12 rounded-2xl font-bold"
            onClick={() => {
              rerouteToCentre(best.id);
              toast.success(`${t("home.movedTo")} ${best.names[lang]}`);
            }}
          >
            {t("centres.useCentre")}
          </Button>
          <Button asChild variant="outline" size="lg" className="min-h-12 rounded-2xl font-bold">
            <a href={mapsUrlFor(best.lat, best.lng, best.name)} target="_blank" rel="noreferrer">
              <Navigation className="size-4" aria-hidden /> {t("centres.navigate")}
            </a>
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {ordered.map((c) => (
          <div
            key={c.id}
            className={cn(
              "surface-card p-4",
              c.id === booking.centreId && "border-primary/60 bg-primary-soft/30",
            )}
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <p className="font-display text-base font-bold leading-snug text-foreground">
                  {c.names[lang]}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3.5 shrink-0" aria-hidden /> {c.distanceKm}{" "}
                  {t("common.km")} · {DISTRICT_NAMES[c.district][lang]}
                </p>
              </div>
              <LoadBadge load={c.loadStatus} />
            </div>
            <div className="mt-3 grid grid-cols-3 items-center gap-2">
              <p className="flex items-center gap-1 text-xs font-semibold">
                <Users className="size-4 text-primary" aria-hidden /> {t("centres.queue")} {c.queue}
              </p>
              <p className="flex items-center gap-1 text-xs font-semibold">
                <Clock className="size-4 text-primary" aria-hidden /> ~{c.waitMin}{" "}
                {t("common.minutes")}
              </p>
              <a
                href={mapsUrlFor(c.lat, c.lng, c.name)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-9 items-center justify-end gap-1 text-xs font-bold text-primary underline-offset-4 hover:underline"
              >
                <Navigation className="size-3.5" aria-hidden /> {t("centres.navigate")}
              </a>
            </div>
            {c.id === booking.centreId && (
              <p className="mt-2 text-xs font-bold text-primary">{t("centres.current")}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card p-3 text-center">
      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-display text-base font-extrabold text-foreground">{value}</p>
    </div>
  );
}
