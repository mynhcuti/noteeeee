"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  CheckCircle2,
  Edit3,
  Handshake,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  PromiseRecord,
  PromiseStatus,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import { deletePromiseAction, savePromiseAction } from "./actions";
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

const PROMISE_STATUSES: Array<{ id: PromiseStatus; vi: string; en: string }> = [
  { id: "not_started", vi: "Đang ấp ủ", en: "Not Started" },
  { id: "in_progress", vi: "Đang thực hiện", en: "In Progress" },
  { id: "completed", vi: "Đã giữ trọn lời hứa ♥", en: "Completed ♥" },
  { id: "postponed", vi: "Dời dịp phù hợp", en: "Postponed" },
  { id: "cancelled", vi: "Đã khép lại", en: "Cancelled" },
];

export function PromisesView({
  profiles,
  activeProfileId,
  promises,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  promises: PromiseRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PromiseRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [recipientId, setRecipientId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<PromiseStatus>("not_started");
  const [notes, setNotes] = useState("");

  const openModal = (item?: PromiseRecord) => {
    if (item) {
      setEditing(item);
      setAuthorId(item.author_profile_id || defaultAuthor);
      setRecipientId(item.recipient_profile_id ?? "");
      setTitle(item.title);
      setDescription(item.description ?? "");
      setDueDate(item.due_date ?? "");
      setStatus(item.status);
      setNotes(item.notes ?? "");
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setRecipientId("");
      setTitle("");
      setDescription("");
      setDueDate("");
      setStatus("not_started");
      setNotes("");
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await savePromiseAction({
        id: editing?.id,
        authorProfileId: authorId,
        promiserProfileId: authorId,
        recipientProfileId: recipientId || null,
        title,
        description,
        dueDate,
        status,
        notes,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu lời hứa!" : "Promise saved!");
      setOpen(false);
      router.refresh();
    });
  };

  const filtered =
    statusFilter === "all"
      ? promises
      : promises.filter((p) => p.status === statusFilter);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Lời Hứa Yêu Thương" : "Gentle Commitments"}
        title={locale === "vi" ? "Những Lời Hứa Giữa Hai Đứa" : "Promises Tracker"}
        subtitle={
          locale === "vi"
            ? "Nơi trân trọng những điều hai bạn hứa cùng nhau với sự dịu dàng, khích lệ tích cực."
            : "Remember meaningful commitments with warmth and supportive reminders."
        }
        actions={
          <Button onClick={() => openModal()}>
            <Plus />
            <span>{locale === "vi" ? "Ghi lời hứa mới" : "Record Promise"}</span>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant={statusFilter === "all" ? "default" : "outline"}
          onClick={() => setStatusFilter("all")}
        >
          {locale === "vi" ? "Tất cả" : "All"}
        </Button>
        {PROMISE_STATUSES.map((s) => (
          <Button
            key={s.id}
            size="sm"
            variant={statusFilter === s.id ? "default" : "outline"}
            onClick={() => setStatusFilter(s.id)}
          >
            {locale === "vi" ? s.vi : s.en}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <ScrapbookEmptyState
          icon={Handshake}
          title={
            locale === "vi"
              ? "Chưa có lời hứa nào trong danh mục này"
              : "No promises recorded yet"
          }
          description={
            locale === "vi"
              ? "Ghi lại những điều nhỏ bạn hứa dành cho người thương để luôn nhớ thực hiện."
              : "Save thoughtful promises and celebrate when you fulfill them together."
          }
          action={
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm lời hứa" : "Add Promise"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((pr) => {
            const stLabel = PROMISE_STATUSES.find((s) => s.id === pr.status)?.[
              locale
            ];
            return (
              <PaperNoteCard
                key={pr.id}
                paperStyle={
                  pr.status === "completed" ? "sticky_pink" : "sticky_cream"
                }
                className="flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{stLabel}</Badge>
                    <div className="flex items-center gap-1">
                      {pr.status !== "completed" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-primary"
                          title="Mark fulfilled"
                          onClick={() => {
                            startTransition(async () => {
                              await savePromiseAction({
                                id: pr.id,
                                authorProfileId:
                                  pr.author_profile_id || defaultAuthor,
                                recipientProfileId: pr.recipient_profile_id,
                                title: pr.title,
                                description: pr.description ?? "",
                                dueDate: pr.due_date ?? "",
                                status: "completed",
                                notes: pr.notes ?? "",
                              });
                              router.refresh();
                            });
                          }}
                        >
                          <CheckCircle2 className="size-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => openModal(pr)}
                      >
                        <Edit3 className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          startTransition(async () => {
                            await deletePromiseAction(pr.id);
                            router.refresh();
                          });
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  <h3 className="font-serif text-lg font-semibold">{pr.title}</h3>
                  {pr.description && (
                    <p className="text-sm text-muted-foreground">
                      {pr.description}
                    </p>
                  )}
                  {pr.due_date && (
                    <div className="text-xs text-primary font-medium">
                      {locale === "vi" ? "Ngày dự định: " : "Target date: "}
                      {formatLocalizedDate(pr.due_date, locale)}
                    </div>
                  )}
                  {pr.completed_date && (
                    <div className="text-xs text-emerald-700 font-medium">
                      {locale === "vi" ? "Hoàn thành ngày: " : "Fulfilled on: "}
                      {formatLocalizedDate(pr.completed_date, locale)}
                    </div>
                  )}
                </div>

                <div className="flex justify-end border-t border-border/60 pt-2.5">
                  <AuthorBadge
                    profileId={pr.author_profile_id}
                    profiles={profiles}
                  />
                </div>
              </PaperNoteCard>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Cập nhật lời hứa"
                  : "Update Promise"
                : locale === "vi"
                  ? "Ghi lại lời hứa mới"
                  : "New Promise"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Theo dõi cam kết yêu thương một cách nhẹ nhàng."
                : "Track commitments gently without pressure."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người hứa / ghi nhận" : "Recorded by"}
            />

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Lời hứa *" : "Promise Title *"}</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Trạng thái" : "Status"}</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PromiseStatus)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {PROMISE_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {locale === "vi" ? s.vi : s.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày dự định" : "Target Date"}</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Dành cho ai" : "Related Person"}</Label>
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="">{locale === "vi" ? "Cả hai" : "Both"}</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Chi tiết" : "Description"}</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu lời hứa" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
