"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  CheckCircle2,
  Compass,
  Edit3,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  BucketListItemRecord,
  PriorityLevel,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  deleteBucketItemAction,
  saveBucketItemAction,
  toggleBucketCompletedAction,
} from "./actions";
import { formatLocalizedDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/primitives";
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

export function BucketListView({
  profiles,
  activeProfileId,
  items,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  items: BucketListItemRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BucketListItemRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("travel");
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");

  const completedCount = items.filter((i) => i.is_completed).length;
  const progressPct =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const openModal = (item?: BucketListItemRecord) => {
    if (item) {
      setEditing(item);
      setAuthorId(item.author_profile_id || defaultAuthor);
      setTitle(item.title);
      setCategory(item.category);
      setPriority(item.priority);
      setTargetDate(item.target_date ?? "");
      setDescription(item.description ?? "");
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setTitle("");
      setCategory("travel");
      setPriority("medium");
      setTargetDate("");
      setDescription("");
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveBucketItemAction({
        id: editing?.id,
        authorProfileId: authorId,
        title,
        category,
        priority,
        targetDate,
        description,
        imageUrls: [],
        isCompleted: editing?.is_completed ?? false,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu ước mơ đôi!" : "Goal saved!");
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Ước mơ Chung" : "Shared Dreams"}
        title={locale === "vi" ? "Couple Bucket List" : "Couple Bucket List"}
        subtitle={
          locale === "vi"
            ? "Danh sách những điều tuyệt vời hai bạn muốn cùng nhau trải nghiệm trong đời."
            : "Adventures, creative projects, and milestones you want to experience together."
        }
        actions={
          <Button onClick={() => openModal()}>
            <Plus />
            <span>{locale === "vi" ? "Thêm mục tiêu" : "Add Dream"}</span>
          </Button>
        }
      />

      {items.length > 0 && (
        <div className="scrapbook-card rounded-2xl p-5 flex flex-col gap-2">
          <div className="flex items-center justify-between text-sm font-medium">
            <span>
              {locale === "vi"
                ? `Đã hoàn thành ${completedCount} / ${items.length} trải nghiệm`
                : `${completedCount} of ${items.length} completed`}
            </span>
            <span className="font-serif text-lg font-bold text-primary">
              {progressPct}%
            </span>
          </div>
          <Progress value={progressPct} />
        </div>
      )}

      {items.length === 0 ? (
        <ScrapbookEmptyState
          icon={Compass}
          title={
            locale === "vi"
              ? "Bucket List đang chờ hai bạn viết nên"
              : "Your Couple Bucket List is empty"
          }
          description={
            locale === "vi"
              ? "Thêm chuyến săn mây, học làm bánh cùng nhau hoặc ngắm pháo hoa đêm giao thừa."
              : "Add travel dreams, cooking classes, or shared creative goals."
          }
          action={
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm điều đầu tiên" : "Add First Goal"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <PaperNoteCard
              key={item.id}
              paperStyle={item.is_completed ? "sticky_pink" : "plain"}
              className="flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Badge variant="cream">{item.category}</Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-primary"
                      onClick={() => {
                        startTransition(async () => {
                          await toggleBucketCompletedAction(
                            item.id,
                            !item.is_completed
                          );
                          router.refresh();
                        });
                      }}
                    >
                      <CheckCircle2
                        className={`size-4 ${
                          item.is_completed ? "fill-primary text-white" : ""
                        }`}
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => openModal(item)}
                    >
                      <Edit3 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        startTransition(async () => {
                          await deleteBucketItemAction(item.id);
                          router.refresh();
                        });
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <h3
                  className={`font-serif text-lg font-semibold ${
                    item.is_completed ? "line-through opacity-80" : ""
                  }`}
                >
                  {item.title}
                </h3>
                {item.description && (
                  <p className="text-sm text-muted-foreground">
                    {item.description}
                  </p>
                )}
                {item.target_date && (
                  <span className="text-xs text-muted-foreground">
                    {formatLocalizedDate(item.target_date, locale)}
                  </span>
                )}
              </div>
              <div className="flex justify-end border-t border-border/60 pt-2">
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
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa mục tiêu"
                  : "Edit Bucket List Goal"
                : locale === "vi"
                  ? "Thêm trải nghiệm vào Bucket List"
                  : "Add Bucket List Goal"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Một trải nghiệm hai bạn muốn thực hiện cùng nhau."
                : "A shared goal or experience to look forward to."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người đề xuất" : "Added by"}
            />
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tên mục tiêu *" : "Goal Title *"}</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Nhóm" : "Category"}</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  <option value="travel">Travel</option>
                  <option value="food">Food & Dining</option>
                  <option value="skill">Learn a Skill</option>
                  <option value="creative">Creative Project</option>
                  <option value="milestone">Milestone</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ưu tiên" : "Priority"}</Label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày mong muốn" : "Target Date"}</Label>
                <Input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Mô tả" : "Description"}</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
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
