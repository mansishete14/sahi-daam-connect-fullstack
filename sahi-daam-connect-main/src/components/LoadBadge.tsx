import { AlertTriangle, CheckCircle2, Flame } from "lucide-react";

import type { LoadStatus } from "@/lib/ai";
import type { Load } from "@/lib/demo-data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const STATUS_MAP: Record<Load, LoadStatus> = {
  LOW: "GREEN",
  MEDIUM: "YELLOW",
  HIGH: "RED",
};

const styles: Record<LoadStatus, string> = {
  GREEN: "bg-success/12 text-foreground border-success/40",
  YELLOW: "bg-warning/25 text-warning-foreground border-warning/60",
  RED: "bg-destructive/12 text-destructive border-destructive/40",
};

const icons: Record<LoadStatus, typeof CheckCircle2> = {
  GREEN: CheckCircle2,
  YELLOW: AlertTriangle,
  RED: Flame,
};

export function LoadBadge({ load, className }: { load: Load | LoadStatus; className?: string }) {
  const { t } = useI18n();
  const status: LoadStatus =
    load === "GREEN" || load === "YELLOW" || load === "RED" ? load : STATUS_MAP[load];
  const Icon = icons[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold",
        styles[status],
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>{t(`load.${status}`)}</span>
    </span>
  );
}
