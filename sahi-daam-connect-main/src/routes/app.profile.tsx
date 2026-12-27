import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Building2,
  Info,
  LogOut,
  MapPin,
  Phone,
  Ruler,
  Sprout,
  Truck,
  WifiOff,
} from "lucide-react";

import { SectionTitle } from "@/components/farmer/FarmerShell";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CENTRES, CROPS, type Centre } from "@/data/demo";
import { useStore } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/app/profile")({
  head: () => ({
    meta: [
      { title: "My Profile & Crops — SAHI DAAM" },
      {
        name: "description",
        content:
          "Farmer profile with village, district, land area, registered crops, vehicle and preferred procurement centre.",
      },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t, lang } = useI18n();
  const { profile, logout, online, toggleOnline } = useStore();
  const navigate = useNavigate();
  const centre = (CENTRES.find((c) => c.id === profile.centreId) ?? CENTRES[0]) as Centre;

  return (
    <div className="space-y-5">
      <SectionTitle title={t("nav.profile")} subtitle={`${profile.village}, ${profile.district}`} />

      <section className="surface-card field-grain p-5">
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-3xl bg-primary font-display text-2xl font-extrabold text-primary-foreground">
            {profile.name.charAt(0)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-2xl font-extrabold text-foreground">
              {profile.name}
            </p>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Phone className="size-4" aria-hidden /> {profile.mobile}
            </p>
          </div>
        </div>
      </section>

      <section className="surface-card divide-y divide-border">
        <Row
          icon={<MapPin className="size-4" aria-hidden />}
          label={t("profile.location")}
          value={`${profile.village}, ${profile.district}, ${profile.state}`}
        />
        <Row
          icon={<Ruler className="size-4" aria-hidden />}
          label={t("profile.landArea")}
          value={profile.landArea}
        />
        <Row
          icon={<Truck className="size-4" aria-hidden />}
          label={t("profile.vehicle")}
          value={profile.vehicle}
        />
        <Row
          icon={<Building2 className="size-4" aria-hidden />}
          label={t("profile.preferredCentre")}
          value={centre.names[lang]}
        />
      </section>

      <section className="surface-card p-5">
        <h2 className="flex items-center gap-2 pb-3 font-display text-lg font-bold text-foreground">
          <Sprout className="size-5 text-primary" aria-hidden /> {t("action.myCrops")}
        </h2>
        <div className="flex flex-wrap gap-2">
          {profile.crops.map((id) => {
            const c = CROPS.find((x) => x.id === id);
            return (
              <span
                key={id}
                className="flex items-center gap-1.5 rounded-2xl border border-primary/25 bg-primary-soft px-3 py-2 text-sm font-bold text-foreground"
              >
                <span aria-hidden>{c?.emoji}</span> {c ? c.names[lang] : id}
              </span>
            );
          })}
        </div>
      </section>

      <section className="surface-card space-y-4 p-5">
        <div>
          <p className="pb-2 text-sm font-bold text-foreground">{t("profile.language")}</p>
          <LanguageSelector className="w-full justify-between" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-bold text-foreground">
              <WifiOff className="size-4 text-muted-foreground" aria-hidden />{" "}
              {t("profile.offlineMode")}
            </p>
            <p className="text-xs text-muted-foreground">{t("offline.body")}</p>
          </div>
          <Switch
            aria-label={t("profile.offlineMode")}
            checked={!online}
            onCheckedChange={toggleOnline}
          />
        </div>
        <div className="flex items-start gap-2 rounded-2xl bg-warning/20 p-3 text-xs font-medium text-warning-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p>{t("profile.demoExplain")}</p>
            <Link to="/about" className="mt-1 inline-block font-bold underline underline-offset-2">
              {t("demo.aboutLink")}
            </Link>
          </div>
        </div>
      </section>

      <Button
        variant="outline"
        size="lg"
        className="min-h-12 w-full rounded-2xl font-bold"
        onClick={() => {
          logout();
          navigate({ to: "/" });
        }}
      >
        <LogOut className="size-4" aria-hidden /> {t("profile.logout")}
      </Button>
    </div>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="px-5 py-4">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <span className="text-primary">{icon}</span> {label}
      </p>
      <p className="mt-0.5 font-semibold leading-snug text-foreground">{value}</p>
    </div>
  );
}
