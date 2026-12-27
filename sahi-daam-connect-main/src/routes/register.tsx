import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Brand } from "@/components/Brand";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CENTRES,
  CROPS,
  DEMO_FARMER,
  DISTRICTS,
  DISTRICT_NAMES,
  VEHICLES,
  type CropId,
} from "@/data/demo";
import { useStore, type FarmerProfile } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "New Farmer Registration — SAHI DAAM" },
      {
        name: "description",
        content:
          "Register as a farmer on SAHI DAAM with your village, crops, land area and preferred procurement centre.",
      },
    ],
  }),
  component: RegisterPage,
});

const STATES = ["Maharashtra", "Madhya Pradesh", "Telangana"] as const;

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  mobile: z.string().regex(/^[0-9]{10}$/),
  crops: z.array(z.string()).min(1),
});

function RegisterPage() {
  const { register } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();

  const [form, setForm] = useState<FarmerProfile>({
    name: "",
    mobile: "",
    village: "",
    district: "Nagpur",
    state: "Maharashtra",
    crops: ["soybean"],
    landArea: "",
    centreId: "c-a",
    vehicle: "Tractor",
  });

  const set = <K extends keyof FarmerProfile>(k: K, v: FarmerProfile[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const toggleCrop = (id: CropId) =>
    setForm((f) => ({
      ...f,
      crops: f.crops.includes(id) ? f.crops.filter((c) => c !== id) : [...f.crops, id],
    }));

  const submit = () => {
    const cleanMobile = form.mobile.replace(/\D/g, "");
    const parsed = profileSchema.safeParse({
      name: form.name,
      mobile: cleanMobile,
      crops: form.crops,
    });
    if (!parsed.success) {
      toast.error(form.crops.length === 0 ? t("reg.cropError") : t("reg.requiredError"));
      return;
    }
    register({ ...form, mobile: cleanMobile });
    toast.success(t("reg.success"));
    navigate({ to: "/app" });
  };

  return (
    <div className="field-grain min-h-screen bg-background">
      <div className="mx-auto w-full max-w-md px-5 pb-16 pt-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="grid size-12 shrink-0 place-items-center rounded-2xl border border-border bg-card"
            aria-label={t("common.back")}
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <Brand size="sm" />
        </div>

        <div className="mt-4">
          <LanguageSelector className="w-full justify-between" />
        </div>

        <h1 className="mt-6 font-display text-3xl font-extrabold text-foreground">
          {t("reg.title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("reg.subtitle")}</p>

        <div className="surface-card mt-5 space-y-5 p-5">
          <Field id="reg-name" label={t("reg.name")}>
            <Input
              id="reg-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder={DEMO_FARMER.name}
              className="min-h-12 rounded-2xl text-base"
            />
          </Field>

          <Field id="reg-mobile" label={t("auth.mobile")}>
            <Input
              id="reg-mobile"
              value={form.mobile}
              inputMode="numeric"
              maxLength={10}
              onChange={(e) => set("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder={DEMO_FARMER.mobile}
              className="min-h-12 rounded-2xl text-base"
            />
          </Field>

          <Field id="reg-village" label={t("reg.village")}>
            <Input
              id="reg-village"
              value={form.village}
              onChange={(e) => set("village", e.target.value)}
              placeholder={DEMO_FARMER.village}
              className="min-h-12 rounded-2xl text-base"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("reg.district")}>
              <Select value={form.district} onValueChange={(v) => set("district", v)}>
                <SelectTrigger className="min-h-12 rounded-2xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISTRICTS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {DISTRICT_NAMES[d][lang]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("reg.state")}>
              <Select value={form.state} onValueChange={(v) => set("state", v)}>
                <SelectTrigger className="min-h-12 rounded-2xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field label={t("reg.crops")}>
            <div className="grid grid-cols-2 gap-2">
              {CROPS.map((c) => {
                const active = form.crops.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleCrop(c.id)}
                    className={cn(
                      "flex min-h-12 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-sm font-semibold transition-colors",
                      active
                        ? "border-primary bg-primary-soft text-foreground"
                        : "border-border bg-card text-foreground",
                    )}
                  >
                    <span className="text-lg" aria-hidden>
                      {c.emoji}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{c.names[lang]}</span>
                    {active && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field id="reg-land" label={t("reg.landArea")}>
            <Input
              id="reg-land"
              value={form.landArea}
              onChange={(e) => set("landArea", e.target.value)}
              placeholder={DEMO_FARMER.landArea}
              className="min-h-12 rounded-2xl text-base"
            />
          </Field>

          <Field label={t("reg.centre")}>
            <Select value={form.centreId} onValueChange={(v) => set("centreId", v)}>
              <SelectTrigger className="min-h-12 rounded-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CENTRES.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.names[lang]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label={t("reg.vehicle")}>
            <Select value={form.vehicle} onValueChange={(v) => set("vehicle", v)}>
              <SelectTrigger className="min-h-12 rounded-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VEHICLES.map((v) => (
                  <SelectItem key={v.id} value={v.names.en}>
                    {v.names[lang]} · {v.capacityLabel[lang]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Button
            size="lg"
            className="min-h-14 w-full rounded-2xl text-base font-bold"
            onClick={submit}
          >
            {t("reg.submit")} <ArrowRight className="size-5" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({ id, label, children }: { id?: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-bold">
        {label}
      </Label>
      {children}
    </div>
  );
}
