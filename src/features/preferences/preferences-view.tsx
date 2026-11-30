"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Edit3,
  Heart,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ConfirmationStatus,
  PreferenceCategory,
  PreferenceRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import { deletePreferenceAction, savePreferenceAction } from "@/features/profile/actions";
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
  VerificationBadge,
} from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

const PREF_CATEGORIES: Array<{
  id: PreferenceCategory;
  vi: string;
  en: string;
}> = [
  { id: "colors", vi: "Màu sắc yêu thích", en: "Favorite Colors" },
  { id: "music", vi: "Âm nhạc", en: "Favorite Music" },
  { id: "artists", vi: "Nghệ sĩ", en: "Favorite Artists" },
  { id: "movies", vi: "Phim điện ảnh", en: "Favorite Movies" },
  { id: "tv_shows", vi: "Phim bộ / Show", en: "TV Shows" },
  { id: "books", vi: "Sách & Truyện", en: "Favorite Books" },
  { id: "activities", vi: "Hoạt động thích làm", en: "Favorite Activities" },
  { id: "flowers", vi: "Loài hoa yêu thích", en: "Favorite Flowers" },
  { id: "fragrances", vi: "Mùi hương / Nước hoa", en: "Fragrances" },
  { id: "places", vi: "Không gian yêu thích", en: "Favorite Places" },
  { id: "fashion", vi: "Gu thời trang", en: "Fashion Style" },
  { id: "accessories", vi: "Phụ kiện & Trang sức", en: "Accessories" },
  { id: "other", vi: "Khác", en: "Other" },
];

export function PreferencesView({
  profiles,
  activeProfileId,
  preferences,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  preferences: PreferenceRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PreferenceRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<PreferenceCategory>("flowers");
  const [description, setDescription] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [imageUrl, setImageUrl] = useState("");
  const [confirmationStatus, setConfirmationStatus] =
    useState<ConfirmationStatus>("confirmed");
  const [sourceNote, setSourceNote] = useState("");
  const [tags, setTags] = useState("");
  const [recordedDate, setRecordedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const openModal = (item?: PreferenceRecord) => {
    if (item) {
      setEditing(item);
      setAuthorId(item.author_profile_id || defaultAuthor);
      setName(item.name);
      setCategory(item.category);
      setDescription(item.description ?? "");
      setRating(item.rating ?? 5);
      setImageUrl(item.image_url ?? "");
      setConfirmationStatus(item.confirmation_status);
      setSourceNote(item.source_note ?? "");
      setTags(item.tags.join(", "));
      setRecordedDate(item.recorded_date);
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setName("");
      setCategory(
        selectedCategory !== "all"
          ? (selectedCategory as PreferenceCategory)
          : "flowers"
      );
      setDescription("");
      setRating(5);
      setImageUrl("");
      setConfirmationStatus("confirmed");
      setSourceNote("");
      setTags("");
      setRecordedDate(new Date().toISOString().slice(0, 10));
    }
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorId) {
      toast.error(
        locale === "vi"
          ? "Vui lòng chọn người ghi nhận."
          : "Please select who is recording this preference."
      );
      return;
    }
    startTransition(async () => {
      const res = await savePreferenceAction({
        id: editing?.id,
        authorProfileId: authorId,
        name,
        category,
        description,
        rating,
        imageUrl,
        confirmationStatus,
        sourceNote,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        recordedDate,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu sở thích!" : "Preference saved!");
      setModalOpen(false);
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deletePreferenceAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã xóa sở thích." : "Deleted.");
      router.refresh();
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return preferences.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) {
        return false;
      }
      if (statusFilter !== "all" && p.confirmation_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [preferences, selectedCategory, statusFilter, search]);

  const getCategoryLabel = (cat: PreferenceCategory) => {
    const found = PREF_CATEGORIES.find((c) => c.id === cat);
    return found ? (locale === "vi" ? found.vi : found.en) : cat;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Thế giới Sở thích" : "Preferences & Interests"}
        title={
          locale === "vi"
            ? "Sở thích, Đam mê & Điều Cô ấy Yêu"
            : "Preferences & Interests"
        }
        subtitle={
          locale === "vi"
            ? "Phân biệt rõ sở thích đã xác nhận, lời cô ấy từng chia sẻ, quan sát cá nhân hay thông tin chưa kiểm chứng."
            : "Clearly distinguish confirmed facts, personally expressed likes, observations, and unverified guesses."
        }
        actions={
          <Button onClick={() => openModal()}>
            <Plus />
            <span>{locale === "vi" ? "Thêm sở thích" : "Add Preference"}</span>
          </Button>
        }
      />

      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === "vi"
                  ? "Tìm loài hoa, mùi hương, bài hát, màu sắc..."
                  : "Search flowers, scents, songs, colors..."
              }
              className="pl-9"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
            aria-label="Filter confirmation status"
          >
            <option value="all">
              {locale === "vi" ? "Mọi mức độ xác thực" : "All verification levels"}
            </option>
            <option value="confirmed">
              {locale === "vi" ? "Đã xác nhận chắc chắn" : "Confirmed fact"}
            </option>
            <option value="expressed">
              {locale === "vi" ? "Cô ấy từng chia sẻ" : "Personally expressed"}
            </option>
            <option value="observation">
              {locale === "vi" ? "Quan sát cá nhân" : "Observation"}
            </option>
            <option value="unverified">
              {locale === "vi" ? "Chưa kiểm chứng" : "Unverified"}
            </option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={selectedCategory === "all" ? "default" : "outline"}
            onClick={() => setSelectedCategory("all")}
          >
            {locale === "vi" ? "Tất cả danh mục" : "All Categories"}
          </Button>
          {PREF_CATEGORIES.map((cat) => (
            <Button
              key={cat.id}
              size="sm"
              variant={selectedCategory === cat.id ? "default" : "outline"}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {locale === "vi" ? cat.vi : cat.en}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <ScrapbookEmptyState
          icon={Heart}
          title={
            locale === "vi"
              ? "Chưa có sở thích nào trong mục này"
              : "No preferences recorded yet"
          }
          description={
            locale === "vi"
              ? "Hãy lưu loài hoa, bài hát, bộ phim hay mùi hương cô ấy yêu thích cùng mức độ xác nhận rõ ràng."
              : "Record favorite flowers, songs, books, or fragrances along with how you learned about them."
          }
          action={
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm sở thích đầu tiên" : "Add First Preference"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <PaperNoteCard
              key={item.id}
              paperStyle="plain"
              className="flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="cream">{getCategoryLabel(item.category)}</Badge>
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
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {item.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image_url}
                    alt={item.name}
                    loading="lazy"
                    className="aspect-[16/10] w-full rounded-xl object-cover border border-border"
                  />
                )}

                <div>
                  <h3 className="font-serif text-lg font-semibold text-foreground">
                    {item.name}
                  </h3>
                  {item.rating && (
                    <div className="flex items-center gap-0.5 mt-1">
                      {Array.from({ length: item.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="size-3.5 fill-primary text-primary"
                        />
                      ))}
                    </div>
                  )}
                </div>

                <VerificationBadge
                  status={item.confirmation_status}
                  locale={locale}
                />

                {item.description && (
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {item.description}
                  </p>
                )}

                {item.source_note && (
                  <p className="text-xs italic text-muted-foreground">
                    {locale === "vi" ? "Nguồn ghi nhận: " : "Source: "}
                    {item.source_note}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                <span className="text-xs text-muted-foreground">
                  {formatLocalizedDate(item.recorded_date, locale)}
                </span>
                <AuthorBadge
                  profileId={item.author_profile_id}
                  profiles={profiles}
                />
              </div>
            </PaperNoteCard>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa sở thích"
                  : "Edit Preference"
                : locale === "vi"
                  ? "Thêm sở thích mới"
                  : "Record Preference"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Hãy chọn đúng trạng thái xác thực để không nhầm lẫn phỏng đoán với sự thật đã xác nhận."
                : "Select the accurate confirmation status so observations are never mistaken for confirmed facts."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người ghi nhận" : "Recorded by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Danh mục *" : "Category *"}</Label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as PreferenceCategory)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {PREF_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "vi" ? c.vi : c.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? "Mức độ xác nhận *"
                    : "Confirmation Status *"}
                </Label>
                <select
                  value={confirmationStatus}
                  onChange={(e) =>
                    setConfirmationStatus(e.target.value as ConfirmationStatus)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="confirmed">
                    {locale === "vi"
                      ? "Đã xác nhận chắc chắn"
                      : "Confirmed preference"}
                  </option>
                  <option value="expressed">
                    {locale === "vi"
                      ? "Cô ấy từng chia sẻ trực tiếp"
                      : "Personally expressed"}
                  </option>
                  <option value="observation">
                    {locale === "vi"
                      ? "Quan sát cá nhân"
                      : "Personal observation"}
                  </option>
                  <option value="unverified">
                    {locale === "vi"
                      ? "Chưa kiểm chứng"
                      : "Unverified information"}
                  </option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label>{locale === "vi" ? "Tên sở thích *" : "Name *"}</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    locale === "vi"
                      ? "Ví dụ: Hoa mẫu đơn hồng pastel"
                      : "e.g. Pastel Pink Peonies"
                  }
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Mức độ yêu thích" : "Rating"}</Label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {"★".repeat(n)} ({n}/5)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Ghi chú chi tiết" : "Description"}</Label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? "Nguồn / Hoàn cảnh biết được"
                    : "Source / Context"}
                </Label>
                <Input
                  value={sourceNote}
                  onChange={(e) => setSourceNote(e.target.value)}
                  placeholder={
                    locale === "vi"
                      ? "Ví dụ: Kể trong buổi hẹn ngày 14/2"
                      : "e.g. Mentioned during dinner"
                  }
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày ghi nhận" : "Date Recorded"}</Label>
                <Input
                  type="date"
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Thẻ (Tags)" : "Tags"}</Label>
              <Input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="hoa, sinh nhật, pastel"
              />
            </div>

            <MediaUploader
              folder="profiles"
              existingUrls={imageUrl ? [imageUrl] : []}
              onUploaded={(files) => {
                if (files[0]?.url) setImageUrl(files[0].url);
              }}
              onRemoveUrl={() => setImageUrl("")}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu sở thích" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
