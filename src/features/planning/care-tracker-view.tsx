"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { HandHeart, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type {
  CareEntryRecord,
  CareEntryType,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import { deleteCareEntryAction, saveCareEntryAction } from "./actions";
import { formatLocalizedDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AuthorBadge,
  PageHeader,
  PaperNoteCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";

const CARE_TYPES: Array<{ id: CareEntryType; vi: string; en: string }> = [
  { id: "thing_that_helps", vi: "Điều giúp dịu lại khi mệt", en: "Things That Help" },
  { id: "support_preference", vi: "Cách muốn được vỗ về / lắng nghe", en: "Preferred Ways of Support" },
  { id: "happy_activity", vi: "Hoạt động làm em vui ngay", en: "Activities That Bring Joy" },
  { id: "avoid_situation", vi: "Điều không thích / nên tránh", en: "Situations to Avoid" },
  { id: "mood_checkin", vi: "Cảm nhận tự nguyện hôm nay", en: "Voluntary Mood Check-in" },
  { id: "care_reminder", vi: "Lời nhắc chăm sóc nhỏ", en: "Gentle Care Reminder" },
];

export function CareTrackerView({
  profiles,
  activeProfileId,
  entries,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  entries: CareEntryRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [typeFilter, setTypeFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [entryType, setEntryType] = useState<CareEntryType>("thing_that_helps");
  const [entryDate, setEntryDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [moodLabel, setMoodLabel] = useState("");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCareEntryAction({
        authorProfileId: authorId,
        entryType,
        entryDate,
        moodLabel: moodLabel || undefined,
        title,
        details,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu ghi chú chăm sóc!" : "Saved!");
      setOpen(false);
      setTitle("");
      setDetails("");
      router.refresh();
    });
  };

  const filtered =
    typeFilter === "all"
      ? entries
      : entries.filter((e) => e.entry_type === typeFilter);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Góc Chăm Sóc" : "Care & Support Journal"}
        title={
          locale === "vi"
            ? "Góc Quan Tâm & Vỗ Về Dịu Dàng"
            : "Mood & Care Tracker"
        }
        subtitle={
          locale === "vi"
            ? "Mọi chia sẻ ở đây đều do hai bạn chủ động viết ra — giúp hiểu cách lắng nghe và chăm sóc nhau đúng ý nhất."
            : "Explicitly user-authored notes on what brings comfort, how to support each other, and gentle care reminders."
        }
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus />
            <span>{locale === "vi" ? "Thêm chia sẻ" : "Add Care Note"}</span>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant={typeFilter === "all" ? "default" : "outline"}
          onClick={() => setTypeFilter("all")}
        >
          {locale === "vi" ? "Tất cả" : "All"}
        </Button>
        {CARE_TYPES.map((ct) => (
          <Button
            key={ct.id}
            size="sm"
            variant={typeFilter === ct.id ? "default" : "outline"}
            onClick={() => setTypeFilter(ct.id)}
          >
            {locale === "vi" ? ct.vi : ct.en}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <ScrapbookEmptyState
          icon={HandHeart}
          title={
            locale === "vi"
              ? "Chưa có ghi chú chăm sóc nào"
              : "No care notes recorded yet"
          }
          description={
            locale === "vi"
              ? "Ghi lại điều làm cô ấy ấm lòng khi buồn, hoặc cách muốn được lắng nghe mà không vội đưa lời khuyên."
              : "Record comforting gestures, preferred ways of receiving support, and uplifting activities."
          }
          action={
            <Button onClick={() => setOpen(true)}>
              <Plus />
              <span>{locale === "vi" ? "Thêm chia sẻ đầu tiên" : "Add Note"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <PaperNoteCard
              key={item.id}
              paperStyle={
                item.entry_type === "avoid_situation"
                  ? "sticky_cream"
                  : "sticky_pink"
              }
              className="flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">
                    {CARE_TYPES.find((c) => c.id === item.entry_type)?.[locale]}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      startTransition(async () => {
                        await deleteCareEntryAction(item.id);
                        router.refresh();
                      });
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <h3 className="font-serif text-lg font-semibold">{item.title}</h3>
                {item.mood_label && (
                  <Badge variant="cream" className="w-fit">
                    {item.mood_label}
                  </Badge>
                )}
                {item.details && (
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {item.details}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                <span>{formatLocalizedDate(item.entry_date, locale)}</span>
                <AuthorBadge
                  profileId={item.author_profile_id}
                  profiles={profiles}
                />
              </div>
            </PaperNoteCard>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "vi"
                ? "Thêm Ghi Chú Quan Tâm"
                : "Add Voluntary Care Note"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Không tự động suy đoán — chỉ lưu những điều hai bạn trực tiếp xác nhận."
                : "Never inferred automatically — only what you explicitly share."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người viết" : "Written by"}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Loại chia sẻ" : "Category"}</Label>
                <select
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value as CareEntryType)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-xs"
                >
                  {CARE_TYPES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "vi" ? c.vi : c.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày" : "Date"}</Label>
                <Input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Ví dụ: Khi em mệt chỉ cần ôm im lặng và mua cacao ấm"
                    : "e.g. Warm hug and quiet listening after a long workday"
                }
              />
            </div>
            {entryType === "mood_checkin" && (
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Tâm trạng (tùy chọn)" : "Mood (optional)"}
                </Label>
                <Input
                  value={moodLabel}
                  onChange={(e) => setMoodLabel(e.target.value)}
                />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Chi tiết" : "Details"}</Label>
              <Textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu lại" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
