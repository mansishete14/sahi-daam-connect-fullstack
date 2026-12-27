import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, Clock, MapPin, Navigation, Ticket } from "lucide-react";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/app-store";
import { mapsUrlFor } from "@/lib/data-mode";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/app/alert")({
  head: () => ({
    meta: [
      { title: "Smart Arrival Alert — SAHI DAAM" },
      {
        name: "description",
        content:
          "SAHI DAAM tells farmers exactly when to start their journey so they arrive just before their token is called.",
      },
    ],
  }),
  component: AlertPage,
});

function AlertPage() {
  const { t, lang } = useI18n();
  const { booking, serving, centre, waitMin } = useStore();
  const leaveNow = waitMin <= centre.travelMin + 10;
  const leaveAt = new Date(Date.now() + Math.max(waitMin - centre.travelMin, 0) * 60000);
  const leaveLabel = leaveAt.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="space-y-5">
      <SectionTitle title={t("alert.title")} subtitle={t("alert.subtitle")} />

      <section className="overflow-hidden rounded-3xl border border-warning/50 bg-card shadow-card">
        <div className="flex items-center gap-3 bg-warning/25 px-5 py-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-warning text-warning-foreground">
            <Bell className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-display text-xl font-extrabold text-foreground">
              {leaveNow ? t("alert.leaveNow") : `${t("alert.comeAt")} ${leaveLabel}`}
            </p>
            <p className="truncate text-xs text-muted-foreground">{centre.names[lang]}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-px bg-border">
          <Cell label={t("home.token")} value={booking.tokenNo} />
          <Cell label={t("queue.servingNow")} value={`#${serving}`} />
          <Cell label={t("home.waiting")} value={`${waitMin} ${t("common.minutes")}`} />
        </div>

        <div className="space-y-4 p-5">
          <p className="rounded-2xl bg-primary-soft/60 p-4 text-sm font-semibold text-foreground">
            {t("alert.message")}
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Info
              icon={<MapPin className="size-4" aria-hidden />}
              label={t("alert.distance")}
              value={`${centre.distanceKm} ${t("common.km")}`}
            />
            <Info
              icon={<Clock className="size-4" aria-hidden />}
              label={t("alert.travelTime")}
              value={`${centre.travelMin} ${t("common.minutes")}`}
            />
          </div>
          <Button asChild size="lg" className="min-h-14 w-full rounded-2xl text-base font-bold">
            <a
              href={mapsUrlFor(centre.lat, centre.lng, centre.name)}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation className="size-5" aria-hidden /> {t("alert.navigate")}
            </a>
          </Button>
          <Button
            asChild
            variant="secondary"
            size="lg"
            className="min-h-12 w-full rounded-2xl font-bold"
          >
            <Link to="/app/checkin">
              <Ticket className="size-4" aria-hidden /> {t("action.checkIn")}
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card px-2 py-3 text-center">
      <p className="truncate text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="font-display text-lg font-extrabold text-primary sm:text-xl">{value}</p>
    </div>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <span className="text-primary">{icon}</span> {label}
      </p>
      <p className="font-display text-lg font-extrabold text-foreground">{value}</p>
    </div>
  );
}
