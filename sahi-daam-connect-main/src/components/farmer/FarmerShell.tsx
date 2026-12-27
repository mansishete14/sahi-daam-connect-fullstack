import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarPlus, Home, IndianRupee, User, Users, WifiOff } from "lucide-react";
import type { ReactNode } from "react";

import { Brand } from "@/components/Brand";
import { LanguageSelector } from "@/components/LanguageSelector";
import { VoiceAssistantPanel, VoiceFab } from "@/components/VoiceAssistant";
import { useStore } from "@/lib/app-store";
import { isMockMode } from "@/lib/data-mode";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/app", labelKey: "nav.home", icon: Home, exact: true },
  { to: "/app/booking", labelKey: "nav.booking", icon: CalendarPlus, exact: false },
  { to: "/app/queue", labelKey: "nav.queue", icon: Users, exact: false },
  { to: "/app/prices", labelKey: "nav.prices", icon: IndianRupee, exact: false },
  { to: "/app/profile", labelKey: "nav.profile", icon: User, exact: false },
] as const;

export function FarmerShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { online, toggleOnline } = useStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3">
          <Link to="/app" className="min-w-0">
            <Brand size="sm" />
          </Link>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-full border border-warning/50 bg-warning/20 px-2 py-0.5 text-[10px] font-bold text-warning-foreground">
              {isMockMode ? t("common.demo") : t("common.live")}
            </span>
            <button
              type="button"
              onClick={toggleOnline}
              className={cn(
                "min-h-8 shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                online
                  ? "border-success/40 bg-success/12 text-foreground"
                  : "border-warning/60 bg-warning/25 text-warning-foreground",
              )}
            >
              {online ? t("offline.toggleOnline") : t("offline.toggleOffline")}
            </button>
          </div>
        </div>
        <div className="px-4 pb-3">
          <LanguageSelector className="w-full justify-between" />
        </div>
        {!online && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2 bg-warning/25 px-4 py-2 text-xs text-warning-foreground"
          >
            <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              <span className="font-bold">{t("offline.title")}</span> — {t("offline.body")}
            </p>
          </div>
        )}
      </header>

      <main className="flex-1 px-4 pb-32 pt-4">{children}</main>

      <VoiceFab />
      <VoiceAssistantPanel />

      <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-border bg-card/95 backdrop-blur">
        <ul className="grid grid-cols-5">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-semibold",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-9 place-items-center rounded-2xl transition-colors",
                      active && "bg-primary-soft text-primary",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{t(item.labelKey)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pb-3">
      <div className="min-w-0">
        <h1 className="truncate font-display text-2xl font-extrabold text-foreground">{title}</h1>
        {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}
