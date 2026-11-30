"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Cake,
  CalendarHeart,
  Edit3,
  Heart,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import type {
  PersonalInformationRecord,
  RelationshipProfile,
  SupportedLocale,
  Workspace,
} from "@/types/database";
import {
  deleteProfileFactAction,
  saveProfileFactAction,
  upsertPrimaryBioAction,
} from "./actions";
import {
  calculateRelationshipDuration,
  formatLocalizedDate,
} from "@/lib/utils/format";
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
  PolaroidCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

interface ProfileViewProps {
  workspace: Workspace;
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  records: PersonalInformationRecord[];
}

export function ProfileView({
  workspace,
  profiles,
  activeProfileId,
  records,
}: ProfileViewProps) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const primaryBio = useMemo(
    () => records.find((r) => r.entry_type === "primary_bio") ?? null,
    [records]
  );

  const factRecords = useMemo(
    () => records.filter((r) => r.entry_type !== "primary_bio"),
    [records]
  );

  const herRelProfile =
    profiles.find((p) => p.is_her_profile) ?? profiles[1] ?? profiles[0];

  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [bioOpen, setBioOpen] = useState(false);
  const [bioAuthor, setBioAuthor] = useState(defaultAuthor);
  const [fullName, setFullName] = useState(
    primaryBio?.full_name ?? herRelProfile?.display_name ?? ""
  );
  const [nickname, setNickname] = useState(
    primaryBio?.nickname ?? herRelProfile?.nickname ?? ""
  );
  const [dob, setDob] = useState(primaryBio?.date_of_birth ?? "");
  const [occupation, setOccupation] = useState(primaryBio?.occupation ?? "");
  const [photoUrl, setPhotoUrl] = useState(
    primaryBio?.profile_photo_url ?? herRelProfile?.avatar_url ?? ""
  );
  const [intro, setIntro] = useState(primaryBio?.description ?? "");
  const [relStart, setRelStart] = useState(
    workspace.relationship_start_date ?? ""
  );

  // Fact modal state
  const [factOpen, setFactOpen] = useState(false);
  const [editingFact, setEditingFact] =
    useState<PersonalInformationRecord | null>(null);
  const [factAuthor, setFactAuthor] = useState(defaultAuthor);
  const [entryType, setEntryType] = useState<
    "fact" | "sizing" | "anniversary_note" | "relationship_note" | "custom"
  >("fact");
  const [factTitle, setFactTitle] = useState("");
  const [factValue, setFactValue] = useState("");
  const [factDesc, setFactDesc] = useState("");
  const [factCategory, setFactCategory] = useState("general");
  const [factTags, setFactTags] = useState("");
  const [factImages, setFactImages] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const duration = calculateRelationshipDuration(
    workspace.relationship_start_date
  );

  const openFactModal = (fact?: PersonalInformationRecord) => {
    if (fact) {
      setEditingFact(fact);
      setFactAuthor(fact.author_profile_id || defaultAuthor);
      setEntryType(
        fact.entry_type === "primary_bio" ? "fact" : fact.entry_type
      );
      setFactTitle(fact.title);
      setFactValue(fact.value ?? "");
      setFactDesc(fact.description ?? "");
      setFactCategory(fact.category || "general");
      setFactTags(fact.tags.join(", "));
      setFactImages(fact.image_urls ?? []);
    } else {
      setEditingFact(null);
      setFactAuthor(defaultAuthor);
      setEntryType("fact");
      setFactTitle("");
      setFactValue("");
      setFactDesc("");
      setFactCategory("general");
      setFactTags("");
      setFactImages([]);
    }
    setFactOpen(true);
  };

  const handleSaveBio = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bioAuthor) {
      toast.error(
        locale === "vi"
          ? "Vui lòng chọn người cập nhật."
          : "Please select an author profile."
      );
      return;
    }
    startTransition(async () => {
      const res = await upsertPrimaryBioAction({
        authorProfileId: bioAuthor,
        fullName,
        nickname,
        dateOfBirth: dob,
        occupation,
        profilePhotoUrl: photoUrl,
        intro,
        relationshipStartDate: relStart,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi" ? "Đã lưu hồ sơ cá nhân!" : "Profile updated!"
      );
      setBioOpen(false);
      router.refresh();
    });
  };

  const handleSaveFact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!factAuthor) {
      toast.error(
        locale === "vi"
          ? "Vui lòng chọn người tạo."
          : "Please select an author profile."
      );
      return;
    }
    startTransition(async () => {
      const res = await saveProfileFactAction({
        id: editingFact?.id,
        authorProfileId: factAuthor,
        entryType,
        title: factTitle,
        value: factValue,
        description: factDesc,
        category: factCategory,
        imageUrls: factImages,
        tags: factTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu thông tin!" : "Detail saved!");
      setFactOpen(false);
      router.refresh();
    });
  };

  const handleDeleteFact = (id: string) => {
    startTransition(async () => {
      const res = await deleteProfileFactAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã xóa mục này." : "Deleted.");
      router.refresh();
    });
  };

  const filteredFacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return factRecords.filter((item) => {
      if (categoryFilter !== "all" && item.entry_type !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.value ?? "").toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [factRecords, searchQuery, categoryFilter]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Hồ sơ của Cô ấy" : "Her Profile"}
        title={
          locale === "vi"
            ? "Thông tin Cá nhân & Chuyện Tụi mình"
            : "Personal Information & Relationship Bio"
        }
        subtitle={
          locale === "vi"
            ? "Nơi lưu giữ những điều nhỏ bé đáng yêu, ngày quan trọng, số đo quà tặng và câu chuyện của riêng hai đứa."
            : "Preserve personal details, relationship milestones, sizing notes, and meaningful facts you add together."
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setBioOpen(true)}>
              <Edit3 />
              <span>
                {locale === "vi" ? "Cập nhật Hồ sơ chính" : "Edit Main Bio"}
              </span>
            </Button>
            <Button onClick={() => openFactModal()}>
              <Plus />
              <span>
                {locale === "vi" ? "Thêm thẻ thông tin" : "Add Detail Card"}
              </span>
            </Button>
          </>
        }
      />

      {/* Hero Scrapbook Bio Card */}
      <div className="scrapbook-card rounded-3xl p-6 sm:p-8 grid gap-6 md:grid-cols-[260px_1fr] items-center">
        <PolaroidCard
          imageUrl={primaryBio?.profile_photo_url ?? herRelProfile?.avatar_url}
          alt={
            primaryBio?.full_name ||
            herRelProfile?.display_name ||
            "Her Portrait"
          }
          caption={
            primaryBio?.nickname ||
            herRelProfile?.nickname ||
            (locale === "vi" ? "Người thương" : "My Favorite Person")
          }
          tilt="left"
        />

        <div className="flex flex-col gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
              {primaryBio?.full_name ||
                herRelProfile?.display_name ||
                (locale === "vi"
                  ? "Chưa điền họ tên đầy đủ"
                  : "Full name not added yet")}
            </h2>
            {primaryBio?.occupation && (
              <p className="text-sm font-medium text-primary mt-0.5">
                {primaryBio.occupation}
              </p>
            )}
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
            {primaryBio?.description ||
              (locale === "vi"
                ? "Nhấn 'Cập nhật Hồ sơ chính' để viết đôi dòng giới thiệu dịu dàng về cô ấy, ngày sinh nhật và ngày hai bạn bắt đầu bên nhau."
                : "Click 'Edit Main Bio' to record her introduction, birthday, and relationship start date.")}
          </p>

          <div className="grid gap-3 sm:grid-cols-2 pt-2">
            <div className="rounded-2xl bg-secondary/60 border border-border p-3.5 flex items-center gap-3">
              <Cake className="size-5 text-primary shrink-0" />
              <div>
                <div className="text-xs text-muted-foreground">
                  {locale === "vi" ? "Ngày sinh nhật" : "Date of Birth"}
                </div>
                <div className="text-sm font-semibold text-foreground">
                  {primaryBio?.date_of_birth
                    ? formatLocalizedDate(primaryBio.date_of_birth, locale)
                    : "—"}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-cream/70 border border-border p-3.5 flex items-center gap-3">
              <CalendarHeart className="size-5 text-primary shrink-0" />
              <div>
                <div className="text-xs text-muted-foreground">
                  {locale === "vi" ? "Ngày bắt đầu yêu" : "Together Since"}
                </div>
                <div className="text-sm font-semibold text-foreground">
                  {workspace.relationship_start_date
                    ? `${formatLocalizedDate(workspace.relationship_start_date, locale)}${
                        duration ? ` · ${duration.totalDays}d` : ""
                      }`
                    : "—"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              locale === "vi"
                ? "Tìm số đo, thông tin nhỏ, thẻ..."
                : "Search profile cards, sizes, tags..."
            }
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", vi: "Tất cả", en: "All" },
            { id: "fact", vi: "Điều nhỏ về em", en: "Facts" },
            { id: "sizing", vi: "Số đo / Size", en: "Sizing" },
            { id: "anniversary_note", vi: "Mốc kỷ niệm", en: "Anniversaries" },
            { id: "relationship_note", vi: "Chuyện tình cảm", en: "Relationship" },
          ].map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={categoryFilter === tab.id ? "default" : "outline"}
              onClick={() => setCategoryFilter(tab.id)}
            >
              {locale === "vi" ? tab.vi : tab.en}
            </Button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredFacts.length === 0 ? (
        <ScrapbookEmptyState
          icon={UserRound}
          title={
            locale === "vi"
              ? "Chưa có thẻ thông tin bổ sung nào"
              : "No custom profile cards yet"
          }
          description={
            locale === "vi"
              ? "Bạn có thể lưu size giày, size nhẫn, cung hoàng đạo, ngôn ngữ yêu thương hoặc bất kỳ điều gì đáng nhớ."
              : "Save ring size, clothing sizes, love languages, or special relationship notes here."
          }
          action={
            <Button onClick={() => openFactModal()}>
              <Plus />
              <span>
                {locale === "vi" ? "Tạo thẻ đầu tiên" : "Create first card"}
              </span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFacts.map((item, idx) => (
            <PaperNoteCard
              key={item.id}
              paperStyle={idx % 2 === 0 ? "plain" : "sticky_cream"}
              className="flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="secondary">{item.entry_type}</Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => openFactModal(item)}
                      aria-label="Edit"
                    >
                      <Edit3 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteFact(item.id)}
                      aria-label="Delete"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <h3 className="font-serif text-lg font-semibold text-foreground">
                  {item.title}
                </h3>
                {item.value && (
                  <div className="rounded-xl bg-secondary/70 px-3 py-1.5 text-sm font-semibold text-primary w-fit">
                    {item.value}
                  </div>
                )}
                {item.description && (
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {item.description}
                  </p>
                )}

                {item.image_urls.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {item.image_urls.map((u) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={u}
                        src={u}
                        alt={item.title}
                        loading="lazy"
                        className="aspect-video w-full rounded-lg object-cover border border-border"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                <div className="flex flex-wrap gap-1">
                  {item.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="text-[11px]">
                      #{tag}
                    </Badge>
                  ))}
                </div>
                <AuthorBadge
                  profileId={item.author_profile_id}
                  profiles={profiles}
                />
              </div>
            </PaperNoteCard>
          ))}
        </div>
      )}

      {/* Primary Bio Dialog */}
      <Dialog open={bioOpen} onOpenChange={setBioOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi"
                ? "Cập nhật Hồ sơ Chính"
                : "Update Main Profile"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Mọi trường đều là tùy chọn — chỉ lưu những thông tin thực sự của hai bạn."
                : "All fields are optional — record only genuine personal details."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBio} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={bioAuthor}
              onChange={setBioAuthor}
              label={
                locale === "vi" ? "Người cập nhật hồ sơ" : "Updated by"
              }
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Họ và tên" : "Full Name"}</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Biệt danh" : "Nickname"}</Label>
                <Input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Ngày sinh nhật" : "Date of Birth"}
                </Label>
                <Input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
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
              <Label>
                {locale === "vi"
                  ? "Công việc / Lĩnh vực"
                  : "Occupation / Field"}
              </Label>
              <Input
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi" ? "Ảnh đại diện Polaroid" : "Portrait Photo"}
              </Label>
              <MediaUploader
                folder="profiles"
                existingUrls={photoUrl ? [photoUrl] : []}
                onUploaded={(files) => {
                  if (files[0]?.url) setPhotoUrl(files[0].url);
                }}
                onRemoveUrl={() => setPhotoUrl("")}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi"
                  ? "Đôi dòng giới thiệu"
                  : "Personal Introduction"}
              </Label>
              <Textarea
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                rows={4}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBioOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Heart />
                )}
                <span>{locale === "vi" ? "Lưu hồ sơ" : "Save Bio"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Fact Card Dialog */}
      <Dialog open={factOpen} onOpenChange={setFactOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingFact
                ? locale === "vi"
                  ? "Chỉnh sửa thẻ thông tin"
                  : "Edit Detail Card"
                : locale === "vi"
                  ? "Thêm thẻ thông tin mới"
                  : "New Profile Detail Card"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Ghi lại các chi tiết đáng nhớ như số đo trang sức, thói quen nhỏ hoặc ghi chú kỷ niệm."
                : "Save helpful personal details, sizing notes, or relationship notes."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveFact} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={factAuthor}
              onChange={setFactAuthor}
              label={locale === "vi" ? "Người tạo thẻ" : "Created by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Phân loại" : "Type"}</Label>
                <select
                  value={entryType}
                  onChange={(e) =>
                    setEntryType(
                      e.target.value as
                        | "fact"
                        | "sizing"
                        | "anniversary_note"
                        | "relationship_note"
                        | "custom"
                    )
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="fact">
                    {locale === "vi" ? "Điều nhỏ về em" : "Personal Fact"}
                  </option>
                  <option value="sizing">
                    {locale === "vi" ? "Số đo / Size" : "Clothing / Ring Size"}
                  </option>
                  <option value="anniversary_note">
                    {locale === "vi" ? "Mốc kỷ niệm" : "Anniversary Note"}
                  </option>
                  <option value="relationship_note">
                    {locale === "vi" ? "Ghi chú tình cảm" : "Relationship Note"}
                  </option>
                  <option value="custom">
                    {locale === "vi" ? "Khác" : "Custom"}
                  </option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
                <Input
                  required
                  value={factTitle}
                  onChange={(e) => setFactTitle(e.target.value)}
                  placeholder={
                    locale === "vi" ? "Ví dụ: Size nhẫn ngón áp út" : "e.g. Ring size"
                  }
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi"
                  ? "Giá trị ngắn gọn (tùy chọn)"
                  : "Short Value (optional)"}
              </Label>
              <Input
                value={factValue}
                onChange={(e) => setFactValue(e.target.value)}
                placeholder={locale === "vi" ? "Ví dụ: Size 11" : "e.g. US 5.5"}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Chi tiết" : "Description"}</Label>
              <Textarea
                rows={3}
                value={factDesc}
                onChange={(e) => setFactDesc(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Thẻ (Tags)" : "Tags"}</Label>
              <Input
                value={factTags}
                onChange={(e) => setFactTags(e.target.value)}
                placeholder="quà tặng, trang sức"
              />
            </div>

            <MediaUploader
              folder="profiles"
              multiple
              existingUrls={factImages}
              onUploaded={(files) =>
                setFactImages((prev) => [
                  ...prev,
                  ...files.map((f) => f.url),
                ])
              }
              onRemoveUrl={(u) =>
                setFactImages((prev) => prev.filter((item) => item !== u))
              }
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFactOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Sparkles />
                )}
                <span>{locale === "vi" ? "Lưu thẻ" : "Save Card"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
