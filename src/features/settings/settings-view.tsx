"use client";
import { Appearance } from "@/components/providers/appearance";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  Loader2,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type {
  RelationshipProfile,
  SupportedLocale,
  Workspace,
} from "@/types/database";
import {
  saveWorkspaceGeneralSettingsAction,
  updateRelationshipProfileAction,
} from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import { PageHeader, PaperNoteCard } from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

export function SettingsView({
  workspace,
  profiles,
}: {
  workspace: Workspace;
  profiles: RelationshipProfile[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [wsName, setWsName] = useState(workspace.name);
  const [tagline, setTagline] = useState(workspace.tagline);
  const [relStart, setRelStart] = useState(
    workspace.relationship_start_date ?? ""
  );
  const [currency, setCurrency] = useState<
    "VND" | "USD" | "EUR" | "JPY" | "KRW" | "SGD"
  >(
    (["VND", "USD", "EUR", "JPY", "KRW", "SGD"].includes(
      workspace.default_currency
    )
      ? workspace.default_currency
      : "VND") as "VND" | "USD" | "EUR" | "JPY" | "KRW" | "SGD"
  );
  const [lang, setLang] = useState<"vi" | "en">(workspace.default_language);
  const [timezone, setTimezone] = useState(workspace.timezone);
  const [newPasscode, setNewPasscode] = useState("");

  const [profileForms, setProfileForms] = useState(() =>
    profiles.map((p) => ({
      id: p.id,
      slot: p.slot,
      displayName: p.display_name,
      nickname: p.nickname ?? "",
      avatarUrl: p.avatar_url ?? "",
      intro: p.intro ?? "",
      preferredLanguage: p.preferred_language,
      profileColor: p.profile_color,
    }))
  );

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveWorkspaceGeneralSettingsAction({
        name: wsName,
        tagline,
        relationshipStartDate: relStart || undefined,
        defaultCurrency: currency,
        defaultLanguage: lang,
        timezone,
        newLockedNotePasscode: newPasscode || undefined,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi" ? "Đã cập nhật cài đặt chung!" : "Settings saved!"
      );
      setNewPasscode("");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Hệ Thống & Sao Lưu" : "System & Data Export"}
        title={
          locale === "vi"
            ? "Cài đặt sổ chung"
            : "Workspace Settings, Profiles & Data Export"
        }
        subtitle={
          locale === "vi"
            ? "Chọn giao diện, chỉnh hồ sơ, bảo vệ ghi chú và sao lưu dữ liệu."
            : "Configure language, currency, Person A & Person B profiles, passcode locks, and structured JSON/CSV exports."
        }
      />

      <Appearance />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">
            <Settings className="size-4" />
            <span>{locale === "vi" ? "Cài đặt chung" : "General & Language"}</span>
          </TabsTrigger>
          <TabsTrigger value="profiles">
            <Users className="size-4" />
            <span>
              {locale === "vi"
                ? "Hai hồ sơ (Person A & B)"
                : "Attribution Profiles"}
            </span>
          </TabsTrigger>
          <TabsTrigger value="export">
            <DatabaseBackup className="size-4" />
            <span>{locale === "vi" ? "Xuất dữ liệu & Sao lưu" : "Export & Backup"}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <form
            onSubmit={handleSaveGeneral}
            className="scrapbook-card rounded-3xl p-6 flex flex-col gap-4 max-w-2xl"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Tên không gian chung" : "Workspace Name"}
                </Label>
                <Input
                  required
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? "Ngày bắt đầu yêu nhau"
                    : "Relationship Start Date"}
                </Label>
                <Input
                  type="date"
                  value={relStart}
                  onChange={(e) => setRelStart(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Tagline</Label>
              <Input
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Ngôn ngữ giao diện" : "Interface Language"}
                </Label>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as "vi" | "en")}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Tiền tệ mặc định" : "Default Currency"}
                </Label>
                <select
                  value={currency}
                  onChange={(e) =>
                    setCurrency(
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
              <div className="flex flex-col gap-1.5">
                <Label>Timezone</Label>
                <Input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-border pt-3">
              <Label>
                {locale === "vi"
                  ? "Đặt / Đổi mã khóa chung cho Ghi chú khóa (tùy chọn)"
                  : "Set / Rotate Shared Locked-Note Passcode"}
              </Label>
              <Input
                type="password"
                value={newPasscode}
                onChange={(e) => setNewPasscode(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Nhập ít nhất 4 ký tự để cập nhật mã khóa..."
                    : "Enter min 4 characters to rotate passcode..."
                }
              />
            </div>

            <Button type="submit" disabled={isPending} className="w-fit">
              {isPending && <Loader2 className="animate-spin" />}
              <span>{locale === "vi" ? "Lưu cài đặt" : "Save Changes"}</span>
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="profiles">
          <div className="grid gap-5 md:grid-cols-2">
            {profileForms.map((pf, idx) => (
              <PaperNoteCard key={pf.id} paperStyle="plain" className="p-6">
                <h3 className="font-serif text-lg font-semibold mb-4">
                  {pf.slot === "person_a" ? "Person A" : "Person B"}
                </h3>
                <div className="flex flex-col gap-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label>
                        {locale === "vi" ? "Tên hiển thị" : "Display Name"}
                      </Label>
                      <Input
                        value={pf.displayName}
                        onChange={(e) => {
                          const next = [...profileForms];
                          next[idx] = {
                            ...next[idx],
                            displayName: e.target.value,
                          };
                          setProfileForms(next);
                        }}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>{locale === "vi" ? "Biệt danh" : "Nickname"}</Label>
                      <Input
                        value={pf.nickname}
                        onChange={(e) => {
                          const next = [...profileForms];
                          next[idx] = { ...next[idx], nickname: e.target.value };
                          setProfileForms(next);
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Label>{locale === "vi" ? "Màu đại diện" : "Color"}:</Label>
                    <input
                      type="color"
                      value={pf.profileColor}
                      onChange={(e) => {
                        const next = [...profileForms];
                        next[idx] = {
                          ...next[idx],
                          profileColor: e.target.value,
                        };
                        setProfileForms(next);
                      }}
                      className="size-8 rounded-lg border border-border cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>{locale === "vi" ? "Giới thiệu" : "Short Intro"}</Label>
                    <Textarea
                      rows={2}
                      value={pf.intro}
                      onChange={(e) => {
                        const next = [...profileForms];
                        next[idx] = { ...next[idx], intro: e.target.value };
                        setProfileForms(next);
                      }}
                    />
                  </div>

                  <MediaUploader
                    folder="profiles"
                    existingUrls={pf.avatarUrl ? [pf.avatarUrl] : []}
                    onUploaded={(files) => {
                      if (files[0]?.url) {
                        const next = [...profileForms];
                        next[idx] = { ...next[idx], avatarUrl: files[0].url };
                        setProfileForms(next);
                      }
                    }}
                    onRemoveUrl={() => {
                      const next = [...profileForms];
                      next[idx] = { ...next[idx], avatarUrl: "" };
                      setProfileForms(next);
                    }}
                  />

                  <Button
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await updateRelationshipProfileAction(pf);
                        if (!res.ok) toast.error(res.error);
                        else
                          toast.success(
                            locale === "vi"
                              ? "Đã lưu hồ sơ!"
                              : "Profile updated!"
                          );
                        router.refresh();
                      });
                    }}
                  >
                    {locale === "vi" ? "Lưu hồ sơ này" : "Save Profile"}
                  </Button>
                </div>
              </PaperNoteCard>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="export" className="flex flex-col gap-5">
          <div className="rounded-2xl border border-border bg-cream/75 p-4 flex items-start gap-3 text-xs text-muted-foreground">
            <ShieldAlert className="size-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-foreground mb-1">
                {locale === "vi"
                  ? "Phân biệt Xuất dữ liệu Người dùng (User Export) và Sao lưu Hạ tầng (Database Backup)"
                  : "User Data Exports vs. Recoverable Infrastructure Backups"}
              </p>
              <p>
                {locale === "vi"
                  ? "Tệp JSON/CSV bên dưới là bản xuất dữ liệu có cấu trúc để hai bạn lưu trữ cá nhân hoặc tra cứu ngoại tuyến — KHÔNG thay thế bản sao lưu vật lý PostgreSQL (`pg_dump` / Supabase Point-in-Time Recovery) dùng để khôi phục toàn bộ hệ thống."
                  : "JSON and CSV downloads below are structured user-level exports for personal archiving and portability—they are NOT a substitute for full PostgreSQL physical/PITR backups (`pg_dump` / Supabase automated backups)."}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <PaperNoteCard paperStyle="sticky_pink" className="flex flex-col gap-3">
              <h3 className="font-serif text-lg font-semibold">
                {locale === "vi"
                  ? "Xuất Toàn Bộ Sổ Lưu Niệm (JSON)"
                  : "Full Structured Export (JSON)"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {locale === "vi"
                  ? "Bao gồm toàn bộ hồ sơ, sở thích, nhật ký, cột mốc, sự kiện, quà tặng, ngân sách và danh sách đường dẫn ảnh."
                  : "Exports all profiles, preferences, journal entries, milestones, gifts, budgets, and photo records."}
              </p>
              <Button asChild className="w-fit mt-auto">
                <a href="/api/export?format=json" download>
                  <Download />
                  <span>
                    {locale === "vi" ? "Tải xuống JSON" : "Download Full JSON"}
                  </span>
                </a>
              </Button>
            </PaperNoteCard>

            <PaperNoteCard paperStyle="plain" className="flex flex-col gap-3">
              <h3 className="font-serif text-lg font-semibold">
                {locale === "vi"
                  ? "Xuất Bảng Tính (CSV chuẩn UTF-8)"
                  : "Tabular CSV Exports"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {locale === "vi"
                  ? "Hỗ trợ đầy đủ dấu Tiếng Việt khi mở bằng Excel hoặc Google Sheets."
                  : "UTF-8 BOM encoded CSV files ready for Excel or Google Sheets."}
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "expenses", label: "Expenses CSV" },
                  { id: "gifts", label: "Gifts CSV" },
                  { id: "wishlist", label: "Wishlist CSV" },
                  { id: "tasks", label: "Tasks CSV" },
                  { id: "places", label: "Places CSV" },
                  { id: "promises", label: "Promises CSV" },
                ].map((ds) => (
                  <Button key={ds.id} variant="outline" size="sm" asChild>
                    <a
                      href={`/api/export?format=csv&dataset=${ds.id}`}
                      download
                    >
                      <FileSpreadsheet />
                      <span>{ds.label}</span>
                    </a>
                  </Button>
                ))}
              </div>
            </PaperNoteCard>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
