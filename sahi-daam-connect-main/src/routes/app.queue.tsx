import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowRight, Bell, Coffee, Loader2, Radio, Users } from "lucide-react";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AVG_SERVICE_MIN, WEIGHING_LANES, expectedWait } from "@/lib/ai";
import { useStore } from "@/lib/app-store";
import { isMockMode } from "@/lib/data-mode";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/queue")({
  head: () => ({
    meta: [
      { title: "Live Procurement Queue — SAHI DAAM" },
      {
        name: "description",
        content:
          "See who is being served right now, your position in the queue and exactly when to leave for the procurement centre.",
      },
    ],
  }),
  component: QueuePage,
});

function QueuePage() {
  const { t, lang } = useI18n();
  const { serving, booking, position, waitMin, centre, online } = useStore();

  const tokens = Array.from(
    { length: Math.max(booking.token - serving + 3, 3) },
    (_, i) => serving + i,
  ).filter((n) => n <= booking.token + 2);
  const approaching = position <= 4;
  const progress = Math.min(100, Math.round(((10 - Math.min(position, 10)) / 10) * 100));
  const leaveInMin = Math.max(waitMin - centre.travelMin, 0);

  return (
    <div className="space-y-5">
      <SectionTitle
        title={t("queue.title")}
        subtitle={centre.names[lang]}
        right={
          <span
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold",
              isMockMode
                ? "border border-warning/50 bg-warning/20 text-warning-foreground"
                : online
                  ? "bg-destructive/10 text-destructive"
                  : "bg-muted text-muted-foreground",
            )}
          >
            <Radio className={cn("size-3.5", online && "animate-pulse")} aria-hidden />
            {isMockMode ? t("common.demo") : t("common.live")}
          </span>
        }
      />

      <section className="surface-card field-grain p-5" aria-live="polite">
        <div className="grid grid-cols-2 gap-4">
          <Big label={t("queue.servingNow")} value={`#${serving}`} tone="muted" />
          <Big label={t("home.token")} value={`#${booking.token}`} tone="primary" />
          <Big label={t("home.position")} value={String(position)} tone="primary" />
          <Big label={t("home.waiting")} value={`${waitMin} ${t("common.minutes")}`} tone="muted" />
        </div>
        <Progress value={progress} className="mt-4 h-3 rounded-full" />
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Activity className="size-4 text-primary" aria-hidden /> {t("queue.moving")}
        </p>
      </section>

      <section
        className={cn(
          "rounded-3xl border p-5",
          approaching ? "border-warning/50 bg-warning/20" : "border-primary/25 bg-primary-soft/60",
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              approaching
                ? "bg-warning text-warning-foreground"
                : "bg-primary text-primary-foreground",
            )}
          >
            {approaching ? (
              <Bell className="size-5" aria-hidden />
            ) : (
              <Coffee className="size-5" aria-hidden />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold text-foreground">
              {approaching ? t("queue.approaching") : t("queue.notTime")}
            </p>
            <p className="text-sm text-muted-foreground">
              {approaching
                ? t("queue.reachIn")
                : `${t("queue.leaveIn")} ${leaveInMin} ${t("common.minutes")} · ${t("queue.travelTime")} ${centre.travelMin} ${t("common.minutes")}`}
            </p>
            <Button asChild size="lg" className="mt-3 min-h-12 w-full rounded-2xl font-bold">
              <Link to="/app/alert">
                {t("queue.viewAlert")} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 pb-4 font-display text-lg font-bold text-foreground">
          <Users className="size-5 text-primary" aria-hidden /> {t("queue.gridTitle")}
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {tokens.map((n) => {
            const isYou = n === booking.token;
            const isServing = n === serving;
            const isProcessing = n === serving + 1;
            const ahead = Math.max(n - serving, 0);
            const est = expectedWait(ahead, WEIGHING_LANES, AVG_SERVICE_MIN);
            return (
              <div
                key={n}
                className={cn(
                  "rounded-2xl border p-3 text-center",
                  isYou
                    ? "border-primary bg-primary text-primary-foreground shadow-lift"
                    : isServing
                      ? "border-success/50 bg-success/12 text-foreground"
                      : isProcessing
                        ? "border-warning/50 bg-warning/20 text-foreground"
                        : "border-border bg-card text-foreground",
                )}
              >
                <p className="font-display text-xl font-extrabold">#{n}</p>
                <p
                  className={cn(
                    "mt-0.5 text-[10px] font-bold",
                    isYou ? "opacity-95" : "text-muted-foreground",
                  )}
                >
                  {isYou ? (
                    t("queue.you")
                  ) : isServing ? (
                    t("queue.servingNow")
                  ) : isProcessing ? (
                    <span className="inline-flex items-center gap-1">
                      <Loader2 className="size-3 animate-spin" aria-hidden />{" "}
                      {t("queue.processing")}
                    </span>
                  ) : (
                    `${est} ${t("common.minutes")}`
                  )}
                </p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          {isMockMode ? t("queue.simNote") : t("queue.liveNote")}
        </p>
      </section>
    </div>
  );
}

function Big({ label, value, tone }: { label: string; value: string; tone: "primary" | "muted" }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          "font-display text-3xl font-extrabold",
          tone === "primary" ? "text-primary" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}
