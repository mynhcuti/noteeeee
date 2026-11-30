"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Edit3,
  Heart,
  Loader2,
  MapPin,
  Milestone,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EventRecord,
  MilestoneRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import { deleteMilestoneAction, saveMilestoneAction } from "./actions";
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
  PolaroidCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

const MILESTONE_CATEGORIES = [
  { id: "first_meeting", vi: "Lần đầu gặp gỡ", en: "First Meeting" },
  { id: "first_date", vi: "Buổi hẹn đầu tiên", en: "First Date" },
  { id: "relationship_beginning", vi: "Chính thức yêu nhau", en: "Relationship Beginning" },
  { id: "anniversary", vi: "Kỷ niệm tình yêu", en: "Anniversary" },
  { id: "first_trip", vi: "Chuyến đi đầu tiên", en: "First Trip Together" },
  { id: "birthday", vi: "Sinh nhật đáng nhớ", en: "Birthday" },
  { id: "special_achievement", vi: "Cột mốc tự hào", en: "Special Achievement" },
  { id: "memorable_experience", vi: "Trải nghiệm khó quên", en: "Memorable Experience" },
];

export function TimelineView({
  profiles,
  activeProfileId,
  milestones,
  events,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  milestones: MilestoneRecord[];
  events: Pick<EventRecord, "id" | "title">[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [yearFilter, setYearFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("all");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MilestoneRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [title, setTitle] = useState("");
  const [milestoneDate, setMilestoneDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [category, setCategory] = useState("memorable_experience");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [relatedEventId, setRelatedEventId] = useState("");

  const years = useMemo(() => {
    const set = new Set<string>();
    milestones.forEach((m) => set.add(m.milestone_date.slice(0, 4)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [milestones]);

  const openModal = (item?: MilestoneRecord) => {
    if (item) {
      setEditing(item);
      setAuthorId(item.author_profile_id || defaultAuthor);
      setTitle(item.title);
      setMilestoneDate(item.milestone_date);
      setCategory(item.category);
      setLocation(item.location ?? "");
      setDescription(item.description ?? "");
      setImageUrls(item.image_urls ?? []);
      setRelatedEventId(item.related_event_id ?? "");
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setTitle("");
      setMilestoneDate(new Date().toISOString().slice(0, 10));
      setCategory("memorable_experience");
      setLocation("");
      setDescription("");
      setImageUrls([]);
      setRelatedEventId("");
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveMilestoneAction({
        id: editing?.id,
        authorProfileId: authorId,
        title,
        milestoneDate,
        category,
        location,
        description,
        imageUrls,
        relatedEventId: relatedEventId || null,
        isFeatured: false,
        tags: [],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu cột mốc!" : "Milestone saved!");
      setOpen(false);
      router.refresh();
    });
  };

  const filtered = useMemo(() => {
    return milestones.filter((m) => {
      if (yearFilter !== "all" && !m.milestone_date.startsWith(yearFilter)) {
        return false;
      }
      if (catFilter !== "all" && m.category !== catFilter) return false;
      return true;
    });
  }, [milestones, yearFilter, catFilter]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Hành trình Bên nhau" : "Our Story"}
        title={
          locale === "vi"
            ? "Dòng Thời Gian Tình Yêu"
            : "Relationship Timeline"
        }
        subtitle={
          locale === "vi"
            ? "Những cột mốc đáng nhớ theo trình tự thời gian từ ngày đầu tiên cho đến hiện tại."
            : "Every meaningful milestone of your journey arranged along an interactive vertical timeline."
        }
        actions={
          <Button onClick={() => openModal()}>
            <Plus />
            <span>{locale === "vi" ? "Thêm cột mốc" : "Add Milestone"}</span>
          </Button>
        }
      />

      {/* Year & Category Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-card px-3 text-xs"
        >
          <option value="all">
            {locale === "vi" ? "Tất cả các năm" : "All Years"}
          </option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-card px-3 text-xs"
        >
          <option value="all">
            {locale === "vi" ? "Tất cả danh mục" : "All Categories"}
          </option>
          {MILESTONE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {locale === "vi" ? c.vi : c.en}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <ScrapbookEmptyState
          icon={Milestone}
          title={
            locale === "vi"
              ? "Chưa có cột mốc nào trên dòng thời gian"
              : "No milestones recorded yet"
          }
          description={
            locale === "vi"
              ? "Ghi lại ngày lần đầu gặp nhau, buổi hẹn đầu tiên, chuyến đi xa hay ngày kỷ niệm của hai bạn."
              : "Add your first meeting, first date, anniversaries, and special trips."
          }
          action={
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm cột mốc đầu tiên" : "Add First Milestone"}</span>
            </Button>
          }
        />
      ) : (
        <div className="relative mx-auto w-full max-w-4xl py-4">
          {/* Center / Left vertical line */}
          <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-primary-pink/55 md:left-1/2 md:-translate-x-1/2" />

          <div className="flex flex-col gap-8">
            {filtered.map((item, idx) => {
              const isLeft = idx % 2 === 0;
              const catLabel =
                MILESTONE_CATEGORIES.find((c) => c.id === item.category)?.[
                  locale
                ] ?? item.category;

              return (
                <div
                  key={item.id}
                  className={`relative flex flex-col md:flex-row ${
                    isLeft ? "md:justify-start" : "md:justify-end"
                  }`}
                >
                  {/* Heart Node */}
                  <div className="absolute left-5 top-6 z-10 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-sm md:left-1/2">
                    <Heart className="size-3.5 fill-current" />
                  </div>

                  <div
                    className={`ml-12 md:ml-0 md:w-[calc(50%-2rem)] scrapbook-card rounded-2xl p-5 flex flex-col gap-3`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="cream">{catLabel}</Badge>
                      <div className="flex items-center gap-1">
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
                              await deleteMilestoneAction(item.id);
                              router.refresh();
                            });
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="text-xs font-semibold text-primary">
                      {formatLocalizedDate(item.milestone_date, locale, {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })}
                    </div>

                    <h3 className="font-serif text-xl font-semibold text-foreground">
                      {item.title}
                    </h3>

                    {item.location && (
                      <div className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="size-3.5 text-primary" />
                        <span>{item.location}</span>
                      </div>
                    )}

                    {item.description && (
                      <p className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    {item.image_urls.length > 0 && (
                      <div className="pt-1">
                        <PolaroidCard
                          imageUrl={item.image_urls[0]}
                          alt={item.title}
                          tilt={isLeft ? "left" : "right"}
                        />
                      </div>
                    )}

                    <div className="flex justify-end border-t border-border/60 pt-2.5">
                      <AuthorBadge
                        profileId={item.author_profile_id}
                        profiles={profiles}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa cột mốc"
                  : "Edit Milestone"
                : locale === "vi"
                  ? "Thêm cột mốc tình yêu"
                  : "Add Relationship Milestone"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Lưu lại khoảnh khắc đáng nhớ trên dòng thời gian chung."
                : "Preserve an important moment on your relationship timeline."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người tạo" : "Created by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày cột mốc *" : "Date *"}</Label>
                <Input
                  type="date"
                  required
                  value={milestoneDate}
                  onChange={(e) => setMilestoneDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Danh mục" : "Category"}</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {MILESTONE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "vi" ? c.vi : c.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Địa điểm" : "Location"}</Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Gắn Sự kiện" : "Linked Event"}</Label>
                <select
                  value={relatedEventId}
                  onChange={(e) => setRelatedEventId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-xs"
                >
                  <option value="">—</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Câu chuyện chi tiết" : "Description"}</Label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <MediaUploader
              folder="memories"
              multiple
              existingUrls={imageUrls}
              onUploaded={(files) =>
                setImageUrls((prev) => [...prev, ...files.map((f) => f.url)])
              }
              onRemoveUrl={(u) =>
                setImageUrls((prev) => prev.filter((x) => x !== u))
              }
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu cột mốc" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
