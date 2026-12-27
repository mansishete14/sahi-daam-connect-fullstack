import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Truck,
  Users,
} from "lucide-react";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { Button } from "@/components/ui/button";
import { CROPS } from "@/data/demo";
import { formatDate } from "@/i18n";
import { useStore } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/app/token")({
  head: () => ({
    meta: [
      { title: "My Token — SAHI DAAM" },
      {
        name: "description",
        content:
          "Your digital procurement token: token number, slot time, centre, crop details and estimated waiting time.",
      },
    ],
  }),
  component: TokenPage,
});

function TokenPage() {
  const { t, lang } = useI18n();
  const { booking, centre, waitMin, checkedIn } = useStore();
  const crop = CROPS.find((c) => c.id === booking.crop) ?? CROPS[0]!;

  const downloadIcs = () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SAHI DAAM//Procurement Token//EN",
      "BEGIN:VEVENT",
      `SUMMARY:SAHI DAAM ${booking.tokenNo} — ${crop.names.en} (${booking.slotTime})`,
      `LOCATION:${centre.name}`,
      `DESCRIPTION:Token ${booking.tokenNo}, ${booking.quantity} qtl, est. wait ${waitMin} min.`,
      `DTSTART:${booking.date.replace(/-/g, "")}T050000Z`,
      `DTEND:${booking.date.replace(/-/g, "")}T060000Z`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sahi-daam-${booking.tokenNo}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <SectionTitle title={t("book.confirmed")} subtitle={t("token.subtitle")} />

      <div className="flex items-center gap-2 rounded-2xl border border-success/40 bg-success/12 p-4 text-sm font-semibold text-foreground">
        <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden />
        <span>{t("token.banner")}</span>
      </div>

      <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
        <div className="field-grain bg-primary px-5 py-6 text-primary-foreground">
          <p className="text-xs font-bold uppercase tracking-widest opacity-95">
            {t("token.label")}
          </p>
          <p className="font-display text-5xl font-extrabold leading-none">{booking.tokenNo}</p>
          <p className="mt-2 text-sm font-semibold opacity-95">
            #{booking.token} · {crop.emoji} {crop.names[lang]} · {booking.quantity}{" "}
            {t("common.quintals")}
          </p>
        </div>

        <div className="relative flex items-center" aria-hidden>
          <span className="absolute -left-3 size-6 rounded-full bg-background" />
          <span className="h-px w-full border-t-2 border-dashed border-border" />
          <span className="absolute -right-3 size-6 rounded-full bg-background" />
        </div>

        <div className="grid grid-cols-2 gap-4 p-5">
          <Row
            icon={<CalendarDays className="size-4" aria-hidden />}
            label={t("token.date")}
            value={formatDate(booking.date, lang)}
          />
          <Row
            icon={<Clock className="size-4" aria-hidden />}
            label={t("token.slotTime")}
            value={booking.slotTime}
          />
          <Row
            icon={<Truck className="size-4" aria-hidden />}
            label={t("token.vehicle")}
            value={booking.vehicle}
          />
          <Row
            icon={<Users className="size-4" aria-hidden />}
            label={t("home.waiting")}
            value={`${waitMin} ${t("common.minutes")}`}
          />
          <div className="col-span-2">
            <Row
              icon={<MapPin className="size-4" aria-hidden />}
              label={t("home.centre")}
              value={centre.names[lang]}
            />
          </div>
        </div>

        <div className="flex items-center gap-4 border-t border-border bg-cream/60 px-5 py-4">
          <TokenQr seed={booking.tokenNo} />
          <p className="min-w-0 text-xs text-muted-foreground">
            {t("token.qrHint")}{" "}
            <span className="font-bold text-foreground">
              {checkedIn ? t("token.active") : t("token.booked")}
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button asChild size="lg" className="min-h-14 rounded-2xl font-bold">
          <Link to="/app/queue">{t("action.liveQueue")}</Link>
        </Button>
        <Button asChild size="lg" variant="secondary" className="min-h-14 rounded-2xl font-bold">
          <Link to="/app/checkin">{t("action.checkIn")}</Link>
        </Button>
      </div>

      <Button
        variant="outline"
        size="lg"
        className="min-h-12 w-full rounded-2xl font-bold"
        onClick={downloadIcs}
      >
        <CalendarPlus className="size-4" aria-hidden /> {t("token.addCalendar")}
      </Button>
    </div>
  );
}

/** Deterministic decorative QR-style visual derived from the token code. */
function TokenQr({ seed }: { seed: string }) {
  const size = 7;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const corner = (x < 2 && y < 2) || (x > 4 && y < 2) || (x < 2 && y > 4);
      const bit = ((hash >>> ((y * size + x) % 24)) & 1) === 1;
      if (corner || bit) cells.push({ x, y });
    }
  }
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="size-16 shrink-0 rounded-xl border border-border bg-card p-1.5"
      role="img"
      aria-label={seed}
    >
      {cells.map((c) => (
        <rect
          key={`${c.x}-${c.y}`}
          x={c.x}
          y={c.y}
          width={0.92}
          height={0.92}
          rx={0.14}
          fill="#1F3D2B"
        />
      ))}
    </svg>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <span className="shrink-0 text-primary">{icon}</span>
        <span className="min-w-0 truncate">{label}</span>
      </p>
      <p className="mt-0.5 font-semibold leading-snug text-foreground">{value}</p>
    </div>
  );
}
