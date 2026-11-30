"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import {
  AlertTriangle,
  BookHeart,
  Globe,
  Heart,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { signInAction, signUpSharedAccountAction } from "./actions";
import { switchLocaleAction } from "@/i18n/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WashiTape } from "@/components/scrapbook/primitives";

export function LoginForm({ configured }: { configured: boolean }) {
  const t = useTranslations("auth");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const router = useRouter();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result =
        mode === "signin"
          ? await signInAction({ email, password })
          : await signUpSharedAccountAction({ email, password });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if ("requiresEmailConfirmation" in result && result.requiresEmailConfirmation) {
        toast.success(
          locale === "vi"
            ? "Đã tạo tài khoản! Vui lòng kiểm tra email để xác nhận trước khi đăng nhập."
            : "Account created! Please confirm your email before signing in."
        );
        setMode("signin");
        return;
      }

      toast.success(
        locale === "vi"
          ? "Chào mừng hai bạn trở lại!"
          : "Welcome back to your scrapbook!"
      );
      router.push("/dashboard");
      router.refresh();
    });
  };

  const toggleLanguage = () => {
    const nextLocale = locale === "vi" ? "en" : "vi";
    startTransition(async () => {
      await switchLocaleAction(nextLocale);
      router.refresh();
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 relative">
      <div className="absolute top-5 right-5">
        <Button variant="secondary" size="sm" onClick={toggleLanguage}>
          <Globe />
          <span>{locale === "vi" ? "Tiếng Việt · Switch EN" : "English · Đổi VI"}</span>
        </Button>
      </div>

      <div className="w-full max-w-md relative">
        <WashiTape
          variant="pink"
          tilt="left"
          className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 w-32"
        />

        <div className="scrapbook-card rounded-3xl p-7 sm:p-9">
          <div className="flex flex-col items-center text-center gap-2 mb-6">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary border border-border text-primary shadow-xs">
              <BookHeart className="size-7" />
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
              {tApp("name")}
            </h1>
            <p className="font-hand text-lg text-muted-foreground">
              {tApp("tagline")}
            </p>
          </div>

          {!configured && (
            <div className="mb-6 rounded-2xl border border-amber-300/80 bg-cream/90 p-4 text-left text-sm">
              <div className="flex items-center gap-2 font-semibold text-foreground mb-1">
                <AlertTriangle className="size-4 text-amber-700 shrink-0" />
                <span>{t("setupRequiredTitle")}</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground mb-2">
                {t("setupRequiredDesc")}
              </p>
              <code className="block rounded-lg bg-card/90 p-2.5 text-[11px] font-mono text-foreground border border-border overflow-x-auto">
                NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
                <br />
                NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
                <br />
                APP_ENCRYPTION_SECRET=32-char-random-secret
              </code>
            </div>
          )}

          <div className="mb-5 text-center">
            <h2 className="font-serif text-lg font-medium text-foreground">
              {mode === "signin" ? t("welcomeBack") : t("createAccountTitle")}
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              {mode === "signin" ? t("signInSubtitle") : t("createAccountSubtitle")}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="shared-email" className="flex items-center gap-1.5">
                <Mail className="size-3.5 text-primary" />
                {t("email")}
              </Label>
              <Input
                id="shared-email"
                type="email"
                autoComplete="email"
                required
                disabled={!configured || isPending}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="couple@example.com"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="shared-password"
                  className="flex items-center gap-1.5"
                >
                  <KeyRound className="size-3.5 text-primary" />
                  {t("password")}
                </Label>
                <Link
                  href="/reset-password"
                  className="text-xs text-primary hover:underline"
                >
                  {t("forgotPassword")}
                </Link>
              </div>
              <Input
                id="shared-password"
                type="password"
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                required
                minLength={8}
                disabled={!configured || isPending}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={!configured || isPending}
              className="mt-2 w-full"
            >
              {isPending ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Heart className="fill-current" />
              )}
              <span>{mode === "signin" ? t("signIn") : t("signUp")}</span>
            </Button>
          </form>

          <div className="mt-5 flex flex-col items-center gap-3 border-t border-border pt-4 text-center">
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              {mode === "signin" ? t("switchToSignUp") : t("switchToSignIn")}
            </button>
            <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" />
              <span>
                {locale === "vi"
                  ? "Một tài khoản chung bảo mật · Hai hồ sơ định danh riêng"
                  : "One secure shared account · Two personal attribution profiles"}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
