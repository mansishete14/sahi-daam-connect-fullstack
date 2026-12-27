import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Building2,
  IndianRupee,
  Info,
  Phone,
  ShieldCheck,
  Sprout,
  Timer,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Brand } from "@/components/Brand";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEMO_FARMER } from "@/data/demo";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/app-store";
import { AUTH_CONFIG, isMockMode } from "@/lib/data-mode";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SAHI DAAM — Har Fasal, Sahi Daam" },
      {
        name: "description",
        content:
          "Book procurement slots, track the live queue, see crop prices and follow your payment — SAHI DAAM brings transparency to agricultural procurement.",
      },
    ],
  }),
  component: LoginPage,
});

const mobileSchema = z.string().regex(/^[0-9]{10}$/);

function LoginPage() {
  const { t } = useI18n();
  const { login } = useStore();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState(DEMO_FARMER.mobile);
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"mobile" | "otp">("mobile");
  const [busy, setBusy] = useState(false);

  const sendOtp = async () => {
    const digits = mobile.replace(/\D/g, "");
    if (!mobileSchema.safeParse(digits).success) {
      toast.error(t("auth.invalidMobile"));
      return;
    }

    if (isMockMode) {
      setStep("otp");
      setOtp(AUTH_CONFIG.demoOtp);
      toast.success(t("auth.otpSentDemo"));
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: `+91${digits}` });
      if (error) throw error;
      setStep("otp");
      toast.success(t("auth.otpSentDemo"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("auth.invalidMobile"));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    const digits = mobile.replace(/\D/g, "");
    if (isMockMode) {
      if (otp.trim() !== AUTH_CONFIG.demoOtp) {
        toast.error(t("auth.invalidOtp"));
        return;
      }
      login(digits);
      navigate({ to: "/app" });
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      toast.error(t("auth.invalidOtp"));
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: `+91${digits}`,
        token: otp,
        type: "sms",
      });
      if (error) throw error;
      login(digits);
      navigate({ to: "/app" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("auth.invalidOtp"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field-grain min-h-screen bg-background">
      <div className="mx-auto w-full max-w-md px-5 pb-16 pt-6">
        <div className="flex items-center justify-between gap-3">
          <Brand size="sm" />
          <span className="shrink-0 rounded-full border border-warning/50 bg-warning/20 px-2.5 py-1 text-[11px] font-bold text-warning-foreground">
            {isMockMode ? t("common.demo") : t("common.live")}
          </span>
        </div>

        <div className="mt-5">
          <LanguageSelector className="w-full justify-between" />
        </div>

        <div className="mt-7 text-center">
          <div className="mx-auto grid size-20 place-items-center rounded-4xl bg-primary text-primary-foreground shadow-lift">
            <Sprout className="size-10" aria-hidden />
          </div>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-foreground">
            {t("brand.name")}
          </h1>
          <p className="mt-1 text-base font-semibold text-primary">{t("brand.tagline")}</p>
          <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
            {t("auth.taglineDesc")}
          </p>
        </div>

        <div className="surface-card mt-6 p-5">
          {isMockMode && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-warning/40 bg-warning/20 px-3 py-2 text-xs font-bold text-warning-foreground">
              <span>{t("auth.demoOtpLabel")}</span>
              <span>{t("demo.badge")}</span>
            </div>
          )}

          {step === "mobile" ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="mobile" className="text-sm font-bold">
                  {t("auth.mobile")}
                </Label>
                <div className="flex items-center gap-2 rounded-2xl border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                  <Phone className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <Input
                    id="mobile"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder={DEMO_FARMER.mobile}
                    className="h-14 border-0 bg-transparent px-0 text-lg font-semibold shadow-none focus-visible:ring-0"
                  />
                </div>
              </div>
              <Button
                size="lg"
                disabled={busy}
                className="min-h-14 w-full rounded-2xl text-base font-bold"
                onClick={sendOtp}
              >
                {t("auth.sendOtp")} <ArrowRight className="size-5" aria-hidden />
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="otp" className="text-sm font-bold">
                  {t("auth.otp")}
                </Label>
                <Input
                  id="otp"
                  inputMode="numeric"
                  maxLength={AUTH_CONFIG.otpLength}
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, AUTH_CONFIG.otpLength))
                  }
                  placeholder={AUTH_CONFIG.demoOtp}
                  className="h-16 rounded-2xl text-center text-3xl font-extrabold tracking-[0.4em]"
                />
              </div>
              <Button
                size="lg"
                disabled={busy}
                className="min-h-14 w-full rounded-2xl text-base font-bold"
                onClick={verify}
              >
                {t("auth.verify")} <ArrowRight className="size-5" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                className="min-h-12 w-full rounded-2xl"
                onClick={() => setStep("mobile")}
              >
                {t("common.back")}
              </Button>
            </div>
          )}

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs font-semibold text-muted-foreground">{t("auth.or")}</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <Button
            asChild
            variant="outline"
            size="lg"
            className="min-h-14 w-full rounded-2xl border-primary/30 bg-primary-soft/50 text-base font-bold text-foreground hover:bg-primary-soft"
          >
            <Link to="/register">
              <UserPlus className="size-5" aria-hidden /> {t("auth.newFarmer")}
            </Link>
          </Button>

          <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>{t("auth.demoHint")}</span>
          </p>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          {[
            { icon: Timer, label: t("auth.featureWait") },
            { icon: IndianRupee, label: t("auth.featurePrice") },
            { icon: ShieldCheck, label: t("auth.featurePay") },
          ].map((f) => (
            <div key={f.label} className="surface-card p-3 text-center">
              <f.icon className="mx-auto size-6 text-primary" aria-hidden />
              <p className="mt-2 text-xs font-semibold leading-tight text-foreground">{f.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 space-y-3">
          <Button
            asChild
            size="lg"
            className="min-h-14 w-full rounded-2xl bg-warning text-base font-bold text-warning-foreground hover:bg-warning/90"
          >
            <Link to="/helpline">
              <Phone className="size-5" aria-hidden /> {t("auth.helplineCta")}
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="lg"
            className="min-h-14 w-full rounded-2xl text-base font-bold"
          >
            <Link to="/ivr">☎️ {t("auth.ivrCta")}</Link>
          </Button>
          <p className="text-center text-xs text-muted-foreground">{t("auth.noPhoneNote")}</p>
        </div>

        <div className="mt-7">
          <p className="text-center text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {t("auth.staffHeading")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Button asChild variant="secondary" className="min-h-12 rounded-2xl font-semibold">
              <Link to="/portal">
                <ShieldCheck className="size-4" aria-hidden /> {t("auth.staffPortal")}
              </Link>
            </Button>
            <Button asChild variant="secondary" className="min-h-12 rounded-2xl font-semibold">
              <Link to="/admin">
                <Building2 className="size-4" aria-hidden /> {t("auth.centreAdmin")}
              </Link>
            </Button>
            <Button asChild variant="secondary" className="min-h-12 rounded-2xl font-semibold">
              <Link to="/gov">
                <BarChart3 className="size-4" aria-hidden /> {t("auth.districtView")}
              </Link>
            </Button>
            <Button asChild variant="secondary" className="min-h-12 rounded-2xl font-semibold">
              <Link to="/auth">
                <ShieldCheck className="size-4" aria-hidden /> {t("auth.staffLogin")}
              </Link>
            </Button>
          </div>
          <div className="mt-4 text-center">
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              <Info className="size-3.5" aria-hidden /> {t("demo.aboutLink")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
