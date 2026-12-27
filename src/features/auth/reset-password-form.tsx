"use client";
import { Buddies } from "@/components/scrapbook/buddies";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, KeyRound, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import {
  requestPasswordResetAction,
  updatePasswordAction,
} from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WashiTape } from "@/components/scrapbook/primitives";

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const router = useRouter();
  const isUpdateMode = searchParams.get("mode") === "update";

  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleRequestReset = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await requestPasswordResetAction(email);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(t("resetEmailSent"));
    });
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updatePasswordAction(newPassword);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Đã cập nhật mật khẩu thành công.");
      router.push("/dashboard");
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md relative">
        <WashiTape
          variant="cream"
          tilt="right"
          className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 w-28"
        />
        <div className="scrapbook-card rounded-3xl p-7 sm:p-9">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-4"
          >
            <ArrowLeft className="size-3.5" />
            <span>{t("signIn")}</span>
          </Link>
          <Buddies className="mx-auto w-36" />
          <h1 className="font-serif text-2xl font-semibold text-foreground">
            {t("resetTitle")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1 mb-6">
            {t("resetSubtitle")}
          </p>

          {isUpdateMode ? (
            <form onSubmit={handleUpdatePassword} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-password">
                  <KeyRound className="inline size-3.5 mr-1 text-primary" />
                  {t("newPassword")}
                </Label>
                <Input
                  id="new-password"
                  type="password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{t("updatePassword")}</span>
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRequestReset} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reset-email">
                  <Mail className="inline size-3.5 mr-1 text-primary" />
                  {t("email")}
                </Label>
                <Input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="couple@example.com"
                />
              </div>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{t("sendResetLink")}</span>
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
