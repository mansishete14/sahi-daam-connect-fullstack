import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Cpu, Database, Gauge, GitBranch } from "lucide-react";

import { Brand } from "@/components/Brand";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Button } from "@/components/ui/button";
import { AVG_SERVICE_MIN, CAPACITY_PER_HOUR, MIN_PER_TOKEN, WEIGHING_LANES } from "@/lib/ai";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/about")({
  component: AboutDemoPage,
});

function AboutDemoPage() {
  const { t } = useI18n();

  const sections = [
    { icon: Gauge, title: t("about.modelTitle"), body: t("about.modelBody") },
    { icon: Cpu, title: t("about.aiTitle"), body: t("about.aiBody") },
    { icon: GitBranch, title: t("about.roadmapTitle"), body: t("about.roadmapBody") },
    { icon: Database, title: t("about.demoTitle"), body: t("about.demoBody") },
  ];

  return (
    <div className="field-grain min-h-screen bg-background">
      <div className="mx-auto w-full max-w-2xl px-5 pb-16 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Brand size="sm" />
          <LanguageSelector />
        </div>

        <div className="mt-6">
          <Button asChild variant="ghost" className="-ml-2 min-h-12 rounded-2xl">
            <Link to="/">
              <ArrowLeft className="size-4" /> {t("common.back")}
            </Link>
          </Button>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-foreground">
            {t("about.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("about.subtitle")}</p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Service time" value={`${AVG_SERVICE_MIN} min`} />
          <StatTile label="Weighing lanes" value={String(WEIGHING_LANES)} />
          <StatTile label="Capacity / hr" value={`~${CAPACITY_PER_HOUR}`} />
          <StatTile label="Min / token" value={`~${MIN_PER_TOKEN}`} />
        </div>

        <div className="mt-6 space-y-4">
          {sections.map((section) => (
            <section key={section.title} className="surface-card p-5">
              <div className="flex items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <section.icon className="size-5" aria-hidden />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {section.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {section.body}
                  </p>
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-card p-3 text-center">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-xl font-extrabold text-primary">{value}</p>
    </div>
  );
}
