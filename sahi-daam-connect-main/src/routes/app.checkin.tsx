import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, MapPin, Navigation, ScanLine, WifiOff } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { Button } from "@/components/ui/button";
import { haversineKm } from "@/lib/ai";
import { useStore } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/app/checkin")({
  head: () => ({
    meta: [
      { title: "GPS Check-in — SAHI DAAM" },
      {
        name: "description",
        content:
          "Activate your procurement token with a GPS check-in when you reach the centre — no paperwork at the gate.",
      },
    ],
  }),
  component: CheckInPage,
});

function CheckInPage() {
  const { t, lang } = useI18n();
  const { booking, centre, checkedIn, checkIn, online } = useStore();
  const [distanceKm, setDistanceKm] = useState<number>(centre.distanceKm);
  const [locating, setLocating] = useState(false);

  const handleRealGps = () => {
    if (!online) {
      toast.error(t("book.offlineDisabled"));
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error(t("checkin.gpsError"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const dist = haversineKm(pos.coords.latitude, pos.coords.longitude, centre.lat, centre.lng);
        setDistanceKm(dist);
        if (dist <= 0.5) {
          checkIn();
          toast.success(`${t("checkin.successTitle")} — ${booking.tokenNo}`);
        } else {
          toast.info(`${t("checkin.tooFar")} (${dist} ${t("common.km")})`);
        }
      },
      () => {
        setLocating(false);
        toast.error(t("checkin.gpsError"));
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleSimulate = () => {
    if (!online) {
      toast.error(t("book.offlineDisabled"));
      return;
    }
    setDistanceKm(0.2);
    checkIn();
    toast.success(`${t("checkin.successTitle")} — ${booking.tokenNo}`);
  };

  return (
    <div className="space-y-5">
      <SectionTitle title={t("checkin.title")} subtitle={centre.names[lang]} />

      <div className="relative h-48 overflow-hidden rounded-3xl border border-border bg-primary-soft/50">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(to right, color-mix(in oklab, var(--border) 70%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 70%, transparent) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
          aria-hidden
        />
        <div className="absolute left-[22%] top-[58%]">
          <span className="pulse-ring grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
            <Navigation className="size-5" aria-hidden />
          </span>
        </div>
        <div className="absolute right-[20%] top-[24%]">
          <span className="grid size-10 place-items-center rounded-full bg-earth text-earth-foreground shadow-soft">
            <MapPin className="size-5" aria-hidden />
          </span>
        </div>
        <svg className="absolute inset-0 size-full" aria-hidden>
          <line
            x1="26%"
            y1="62%"
            x2="76%"
            y2="30%"
            stroke="var(--primary)"
            strokeWidth="3"
            strokeDasharray="8 8"
          />
        </svg>
      </div>

      <section className="surface-card p-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {t("checkin.distance")}
            </p>
            <p className="font-display text-3xl font-extrabold text-primary">
              {distanceKm} {t("common.km")}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {t("home.status")}
            </p>
            <p className="font-display text-xl font-bold text-foreground">
              {checkedIn ? t("checkin.checkedIn") : t("checkin.available")}
            </p>
          </div>
        </div>

        <p className="mt-4 rounded-2xl bg-secondary p-3 text-xs leading-relaxed text-muted-foreground">
          {t("checkin.permHint")}
        </p>

        {!online && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-warning/50 bg-warning/20 p-3 text-xs font-semibold text-warning-foreground">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            <span>{t("book.offlineDisabled")}</span>
          </div>
        )}

        {checkedIn ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 space-y-3 rounded-2xl border border-success/40 bg-success/12 p-4"
          >
            <p className="flex items-center gap-2 font-display text-lg font-extrabold text-foreground">
              <CheckCircle2 className="size-5 text-primary" aria-hidden />{" "}
              {t("checkin.successTitle")}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-muted-foreground">
                  {t("home.token")}
                </p>
                <p className="font-display text-2xl font-extrabold">{booking.tokenNo}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-muted-foreground">
                  {t("home.status")}
                </p>
                <p className="font-display text-2xl font-extrabold text-primary">
                  {t("token.active")}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{t("checkin.successBody")}</p>
            <Button asChild size="lg" className="min-h-12 w-full rounded-2xl font-bold">
              <Link to="/app/queue">{t("action.liveQueue")}</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <Button
              size="lg"
              disabled={!online || locating}
              className="min-h-14 w-full rounded-2xl text-base font-bold"
              onClick={handleRealGps}
            >
              <Navigation className="size-5" aria-hidden /> {t("checkin.useGps")}
            </Button>
            <Button
              variant="outline"
              size="lg"
              disabled={!online}
              className="min-h-12 w-full rounded-2xl font-bold"
              onClick={handleSimulate}
            >
              <ScanLine className="size-5" aria-hidden /> {t("checkin.simulate")}
            </Button>
          </div>
        )}

        <p className="mt-4 text-center text-xs text-muted-foreground">{t("checkin.demoNote")}</p>
      </section>
    </div>
  );
}
