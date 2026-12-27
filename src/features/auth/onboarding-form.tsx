"use client";
import { Buddies } from "@/components/scrapbook/buddies";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { Heart, Loader2, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { completeOnboardingAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WashiTape } from "@/components/scrapbook/primitives";

export function OnboardingForm() {
  const t = useTranslations("onboarding");
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [workspaceName, setWorkspaceName] = useState("2 bọn mình");
  const [relationshipStartDate, setRelationshipStartDate] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState<
    "VND" | "USD" | "EUR" | "JPY" | "KRW" | "SGD"
  >("VND");
  const [defaultLanguage, setDefaultLanguage] = useState<"vi" | "en">(
    locale === "en" ? "en" : "vi"
  );

  const [personAName, setPersonAName] = useState("");
  const [personANickname, setPersonANickname] = useState("");
  const [personAColor, setPersonAColor] = useState("#C97895");

  const [personBName, setPersonBName] = useState("");
  const [personBNickname, setPersonBNickname] = useState("");
  const [personBColor, setPersonBColor] = useState("#7B9EAF");

  const [herSlot, setHerSlot] = useState<"person_a" | "person_b">("person_b");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await completeOnboardingAction({
        workspaceName,
        relationshipStartDate: relationshipStartDate || undefined,
        defaultCurrency,
        defaultLanguage,
        personAName,
        personANickname,
        personAColor,
        personBName,
        personBNickname,
        personBColor,
        herSlot,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(
        defaultLanguage === "vi"
          ? "Đã khởi tạo không gian lưu niệm chung!"
          : "Your shared scrapbook is ready!"
      );
      router.push("/dashboard");
      router.refresh();
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl relative">
        <WashiTape
          variant="pink"
          tilt="left"
          className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 w-36"
        />
        <div className="scrapbook-card rounded-3xl p-6 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-medium text-primary mb-2">
            <Sparkles className="size-4" />
            <span>2 bọn mình · Setup</span>
          </div>
          <Buddies className="mx-auto w-36" />
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5 mb-6">
            {t("subtitle")}
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5 sm:col-span-1">
                <Label htmlFor="ws-name">{t("workspaceName")}</Label>
                <Input
                  id="ws-name"
                  required
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="rel-start">{t("relationshipStartDate")}</Label>
                <Input
                  id="rel-start"
                  type="date"
                  value={relationshipStartDate}
                  onChange={(e) => setRelationshipStartDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="def-currency">{t("defaultCurrency")}</Label>
                <select
                  id="def-currency"
                  value={defaultCurrency}
                  onChange={(e) =>
                    setDefaultCurrency(
                      e.target.value as
                        | "VND"
                        | "USD"
                        | "EUR"
                        | "JPY"
                        | "KRW"
                        | "SGD"
                    )
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="VND">VND (₫)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="JPY">JPY (¥)</option>
                  <option value="KRW">KRW (₩)</option>
                  <option value="SGD">SGD (S$)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Person A */}
              <div className="rounded-2xl border border-border bg-secondary/40 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-serif font-semibold text-foreground">
                    <Users className="size-4 text-primary" />
                    {t("personA")}
                  </span>
                  <input
                    type="color"
                    aria-label="Person A color"
                    value={personAColor}
                    onChange={(e) => setPersonAColor(e.target.value)}
                    className="size-7 rounded-lg border border-border cursor-pointer"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pa-name">{t("displayName")} *</Label>
                  <Input
                    id="pa-name"
                    required
                    value={personAName}
                    onChange={(e) => setPersonAName(e.target.value)}
                    placeholder="Ví dụ: Minh"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pa-nick">{t("nickname")}</Label>
                  <Input
                    id="pa-nick"
                    value={personANickname}
                    onChange={(e) => setPersonANickname(e.target.value)}
                    placeholder="Ví dụ: Anh / Gấu"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer mt-1">
                  <input
                    type="radio"
                    name="herSlot"
                    checked={herSlot === "person_a"}
                    onChange={() => setHerSlot("person_a")}
                  />
                  <span>{t("isHerProfile")}</span>
                </label>
              </div>

              {/* Person B */}
              <div className="rounded-2xl border border-border bg-cream/55 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-serif font-semibold text-foreground">
                    <Heart className="size-4 text-primary" />
                    {t("personB")}
                  </span>
                  <input
                    type="color"
                    aria-label="Person B color"
                    value={personBColor}
                    onChange={(e) => setPersonBColor(e.target.value)}
                    className="size-7 rounded-lg border border-border cursor-pointer"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pb-name">{t("displayName")} *</Label>
                  <Input
                    id="pb-name"
                    required
                    value={personBName}
                    onChange={(e) => setPersonBName(e.target.value)}
                    placeholder="Ví dụ: Linh"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pb-nick">{t("nickname")}</Label>
                  <Input
                    id="pb-nick"
                    value={personBNickname}
                    onChange={(e) => setPersonBNickname(e.target.value)}
                    placeholder="Ví dụ: Em / Thỏ"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer mt-1">
                  <input
                    type="radio"
                    name="herSlot"
                    checked={herSlot === "person_b"}
                    onChange={() => setHerSlot("person_b")}
                  />
                  <span>{t("isHerProfile")}</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div className="flex items-center gap-2 text-xs">
                <Label htmlFor="onboard-lang">Ngôn ngữ / Language:</Label>
                <select
                  id="onboard-lang"
                  value={defaultLanguage}
                  onChange={(e) =>
                    setDefaultLanguage(e.target.value as "vi" | "en")
                  }
                  className="rounded-lg border border-input bg-card px-2.5 py-1 text-xs"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>

              <Button type="submit" size="lg" disabled={isPending}>
                {isPending ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Heart className="fill-current" />
                )}
                <span>{t("completeSetup")}</span>
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
