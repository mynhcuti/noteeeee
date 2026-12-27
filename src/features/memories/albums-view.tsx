"use client";
import { Stickers } from "@/components/scrapbook/stickers";
import { celebrate } from "@/components/scrapbook/celebrate";
import { useQuickCreate } from "@/components/navigation/pocket";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Columns3,
  FolderHeart,
  Grid,
  Heart,
  Images,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EventRecord,
  JournalEntryRecord,
  MemoryRecord,
  PhotoAlbumRecord,
  PhotoRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  addPhotosBatchAction,
  deletePhotoAlbumAction,
  permanentlyDeletePhotoAction,
  saveMemoryHighlightAction,
  savePhotoAlbumAction,
  togglePhotoArchiveOrFavAction,
} from "./actions";
import { formatLocalizedDate } from "@/lib/utils/format";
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
import {
  MediaUploader,
  type UploadedFileResult,
} from "@/components/media/media-uploader";

interface AlbumsViewProps {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  albums: PhotoAlbumRecord[];
  photos: PhotoRecord[];
  memories: MemoryRecord[];
  events: Pick<EventRecord, "id" | "title">[];
  journals: Pick<JournalEntryRecord, "id" | "title">[];
}

export function AlbumsView({
  profiles,
  activeProfileId,
  albums,
  photos,
  memories,
  events,
  journals,
}: AlbumsViewProps) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [selectedAlbumId, setSelectedAlbumId] = useState<string>("all");
  const [layoutMode, setLayoutMode] = useState<"grid" | "masonry">("grid");
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");

  // Lightbox & Slideshow
  const swipe = React.useRef([0,0]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [slideshowPlaying, setSlideshowPlaying] = useState(false);

  // Create Album Dialog
  const [albumOpen, setAlbumOpen] = useState(false);
  const [albumAuthor, setAlbumAuthor] = useState(defaultAuthor);
  const [albumTitle, setAlbumTitle] = useState("");
  const [albumDesc, setAlbumDesc] = useState("");
  const [albumDate, setAlbumDate] = useState("");

  // Upload Photos Dialog
  const [uploadOpen, setUploadOpen] = useState(false);
  const [photoAuthor, setPhotoAuthor] = useState(defaultAuthor);
  const [targetAlbumId, setTargetAlbumId] = useState("");
  const [caption, setCaption] = useState("");
  const [takenDate, setTakenDate] = useState("");
  const [photoTags, setPhotoTags] = useState("");
  const [relatedEventId, setRelatedEventId] = useState("");
  const [relatedJournalId, setRelatedJournalId] = useState("");
  const [uploadedBatch, setUploadedBatch] = useState<UploadedFileResult[]>([]);

  // Memory Highlight Dialog
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memAuthor, setMemAuthor] = useState(defaultAuthor);
  const [memTitle, setMemTitle] = useState("");
  const [memDate, setMemDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [memLocation, setMemLocation] = useState("");
  const [memStory, setMemStory] = useState("");
  const [memCover, setMemCover] = useState("");

  const visiblePhotos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return photos.filter((p) => {
      if (Boolean(p.is_archived) !== showArchived) return false;
      if (selectedAlbumId !== "all" && p.album_id !== selectedAlbumId) {
        return false;
      }
      if (!q) return true;
      return (
        (p.caption ?? "").toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [photos, selectedAlbumId, showArchived, search]);

  useEffect(() => {
    if (!slideshowPlaying || lightboxIndex === null || visiblePhotos.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setLightboxIndex((prev) =>
        prev === null ? 0 : (prev + 1) % visiblePhotos.length
      );
    }, 3500);
    return () => window.clearInterval(timer);
  }, [slideshowPlaying, lightboxIndex, visiblePhotos.length]);

  const handleSaveAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await savePhotoAlbumAction({
        authorProfileId: albumAuthor,
        title: albumTitle,
        description: albumDesc,
        albumDate,
        tags: [],
        isFavorite: false,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã tạo album mới!" : "Album created!");
      setAlbumOpen(false);
      setAlbumTitle("");
      setAlbumDesc("");
      router.refresh();
    });
  };

  const handleSavePhotos = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadedBatch.length === 0) {
      toast.error(
        locale === "vi"
          ? "Vui lòng tải lên ít nhất 1 ảnh."
          : "Please upload at least one image."
      );
      return;
    }
    startTransition(async () => {
      const res = await addPhotosBatchAction({
        authorProfileId: photoAuthor,
        albumId: targetAlbumId || null,
        caption,
        takenDate,
        relatedEventId: relatedEventId || null,
        relatedJournalId: relatedJournalId || null,
        tags: photoTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        files: uploadedBatch.map((f) => ({
          storagePath: f.storagePath,
          url: f.url,
          sizeBytes: f.sizeBytes,
        })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu ảnh vào album!" : "Photos saved!");
      setUploadOpen(false);
      setUploadedBatch([]);
      setCaption("");
      router.refresh();
    });
  };

  const handleSaveMemory = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveMemoryHighlightAction({
        authorProfileId: memAuthor,
        title: memTitle,
        memoryDate: memDate,
        location: memLocation,
        story: memStory,
        coverImageUrl: memCover,
        tags: [],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu kỷ niệm!" : "Memory saved!");
      setMemoryOpen(false);
      setMemTitle("");
      setMemStory("");
      setMemCover("");
      router.refresh();
    });
  };

  const currentLightboxPhoto =
    lightboxIndex !== null ? visiblePhotos[lightboxIndex] ?? null : null;

  useQuickCreate(() => setMemoryOpen(true));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Thư viện Kỷ niệm" : "Visual Memory Library"}
        title={
          locale === "vi" ? "Album của tụi mình" : "Photo Albums & Memories"
        }
        subtitle={
          locale === "vi"
            ? "Lưu giữ từng khung hình Polaroid, xem trình chiếu slideshow, gắn với nhật ký & sự kiện."
            : "Organize albums, view Polaroid grids or masonry galleries, launch slideshows, and preserve stories."
        }
        actions={
          <>
            <Button variant="cream" onClick={() => setMemoryOpen(true)}>
              <Sparkles />
              <span>{locale === "vi" ? "Lưu Kỷ niệm" : "Add Memory"}</span>
            </Button>
            <Button variant="secondary" onClick={() => setAlbumOpen(true)}>
              <FolderHeart />
              <span>{locale === "vi" ? "Tạo Album" : "New Album"}</span>
            </Button>
            <Button onClick={() => setUploadOpen(true)}>
              <Plus />
              <span>{locale === "vi" ? "Tải ảnh lên" : "Upload Photos"}</span>
            </Button>
          </>
        }
      />

      <Tabs defaultValue="gallery">
        <TabsList>
          <TabsTrigger value="gallery">
            <Images className="size-4" />
            <span>
              {locale === "vi" ? "Thư viện Ảnh" : "Photo Gallery"} ({photos.filter((p) => !p.is_archived).length})
            </span>
          </TabsTrigger>
          <TabsTrigger value="memories">
            <Heart className="size-4" />
            <span>
              {locale === "vi" ? "Câu chuyện Kỷ niệm" : "Saved Memories"} ({memories.length})
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="gallery" className="flex flex-col gap-5">
          {/* Albums Strip */}
          {albums.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={selectedAlbumId === "all" ? "default" : "outline"}
                onClick={() => setSelectedAlbumId("all")}
              >
                {locale === "vi" ? "Tất cả ảnh" : "All Photos"}
              </Button>
              {albums.map((alb) => (
                <div key={alb.id} className="inline-flex items-center gap-1">
                  <Button
                    size="sm"
                    variant={selectedAlbumId === alb.id ? "default" : "outline"}
                    onClick={() => setSelectedAlbumId(alb.id)}
                  >
                    {alb.title}
                  </Button>
                  {selectedAlbumId === alb.id && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        startTransition(async () => {
                          await deletePhotoAlbumAction(alb.id);
                          setSelectedAlbumId("all");
                          router.refresh();
                        });
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Tìm theo chú thích hoặc thẻ..."
                    : "Search captions or tags..."
                }
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {visiblePhotos.length > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setLightboxIndex(0);
                    setSlideshowPlaying(true);
                  }}
                >
                  <Play />
                  <span>Slideshow</span>
                </Button>
              )}
              <Button
                size="sm"
                variant={layoutMode === "grid" ? "default" : "outline"}
                onClick={() => setLayoutMode("grid")}
              >
                <Grid />
              </Button>
              <Button
                size="sm"
                variant={layoutMode === "masonry" ? "default" : "outline"}
                onClick={() => setLayoutMode("masonry")}
              >
                <Columns3 />
              </Button>
              <Button
                size="sm"
                variant={showArchived ? "cream" : "outline"}
                onClick={() => setShowArchived((v) => !v)}
              >
                <Archive />
                <span>
                  {locale === "vi" ? "Kho lưu trữ" : "Archived"}
                </span>
              </Button>
            </div>
          </div>

          {visiblePhotos.length === 0 ? (
            <ScrapbookEmptyState
              icon={Images}
              title={
                showArchived
                  ? locale === "vi"
                    ? "Không có ảnh nào trong kho lưu trữ"
                    : "No archived photos"
                  : locale === "vi"
                    ? "Chưa có bức ảnh nào trong album này"
                    : "No photos uploaded yet"
              }
              description={
                locale === "vi"
                  ? "Tải lên những tấm hình kỷ niệm để tạo góc Polaroid lưu giữ thanh xuân."
                  : "Upload photos to build your shared Polaroid gallery."
              }
              action={
                !showArchived && (
                  <Button onClick={() => setUploadOpen(true)}>
                    <Plus />
                    <span>{locale === "vi" ? "Tải ảnh đầu tiên" : "Upload Photos"}</span>
                  </Button>
                )
              }
            />
          ) : layoutMode === "grid" ? (
            <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {visiblePhotos.map((photo, idx) => (
                <div key={photo.id} className="relative group">
                  <PolaroidCard
                    imageUrl={photo.url}
                    alt={photo.caption || "Memory"}
                    caption={photo.caption}
                    dateLabel={
                      photo.taken_date
                        ? formatLocalizedDate(photo.taken_date, locale)
                        : undefined
                    }
                    tilt={idx % 2 === 0 ? "left" : "right"}
                    onClick={() => {
                      setSlideshowPlaying(false);
                      setLightboxIndex(idx);
                    }}
                  />
                  <div className="mt-2 flex items-center justify-between px-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => {
                        startTransition(async () => {
                          const result=await togglePhotoArchiveOrFavAction(photo.id, {
                            is_favorite: !photo.is_favorite,
                          });
                          if(!result.ok) return void toast.error(result.error);
                          if(!photo.is_favorite) celebrate("♥",5);
                          router.refresh();
                        });
                      }}
                    >
                      <Star
                        className={`size-3.5 ${
                          photo.is_favorite ? "fill-primary text-primary" : ""
                        }`}
                      />
                    </Button>
                    {showArchived ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            startTransition(async () => {
                              await togglePhotoArchiveOrFavAction(photo.id, {
                                is_archived: false,
                              });
                              router.refresh();
                            });
                          }}
                        >
                          <RotateCcw />
                          <span>{locale === "vi" ? "Khôi phục" : "Restore"}</span>
                        </Button>
                        <Button
                          variant="destructive"
                          size="icon"
                          className="size-7"
                          onClick={() => {
                            startTransition(async () => {
                              await permanentlyDeletePhotoAction(photo.id);
                              router.refresh();
                            });
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          startTransition(async () => {
                            await togglePhotoArchiveOrFavAction(photo.id, {
                              is_archived: true,
                            });
                            router.refresh();
                          });
                        }}
                        title="Archive"
                      >
                        <Archive className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
              {visiblePhotos.map((photo, idx) => (
                <div
                  key={photo.id}
                  onClick={() => setLightboxIndex(idx)}
                  className="break-inside-avoid polaroid-frame rounded-xl cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt={photo.caption || "Photo"}
                    loading="lazy"
                    className="w-full rounded-lg object-cover"
                  />
                  {photo.caption && (
                    <p className="mt-2 font-hand text-lg">{photo.caption}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="memories" className="flex flex-col gap-4">
          {memories.length === 0 ? (
            <ScrapbookEmptyState
              icon={Heart}
              title={
                locale === "vi"
                  ? "Chưa có câu chuyện kỷ niệm nào"
                  : "No highlight memories saved yet"
              }
              description={
                locale === "vi"
                  ? "Tạo các thẻ kỷ niệm để kết nối với địa điểm, dòng thời gian và bảng tổng quan."
                  : "Create highlight memories to link with places, milestones, and your dashboard."
              }
              action={
                <Button onClick={() => setMemoryOpen(true)}>
                  <Plus />
                  <span>{locale === "vi" ? "Lưu kỷ niệm đầu tiên" : "Add Memory"}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {memories.map((m) => (
                <PaperNoteCard key={m.id} paperStyle="plain" className="flex flex-col gap-3">
                  {m.cover_image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.cover_image_url}
                      alt={m.title}
                      loading="lazy"
                      className="aspect-[16/10] w-full rounded-xl object-cover border border-border"
                    />
                  )}
                  <div className="text-xs text-primary font-medium">
                    {formatLocalizedDate(m.memory_date, locale)}
                    {m.location ? ` · ${m.location}` : ""}
                  </div>
                  <h3 className="font-serif text-lg font-semibold">{m.title}</h3>
                  {m.story && (
                    <p className="text-sm text-muted-foreground whitespace-pre-line">
                      {m.story}
                    </p>
                  )}
                  <div className="mt-auto pt-2 flex justify-end">
                    <AuthorBadge
                      profileId={m.author_profile_id}
                      profiles={profiles}
                    />
                  </div>
                </PaperNoteCard>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Lightbox & Slideshow Overlay */}
      {currentLightboxPhoto && lightboxIndex !== null && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 text-white">
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSlideshowPlaying((p) => !p)}
            >
              {slideshowPlaying ? <Pause /> : <Play />}
              <span>{slideshowPlaying ? "Pause" : "Slideshow"}</span>
            </Button>
            <Button
              size="icon"
              variant="secondary"
              onClick={() => {
                setSlideshowPlaying(false);
                setLightboxIndex(null);
              }}
            >
              <X />
            </Button>
          </div>

          <div className="relative flex max-h-[80vh] max-w-4xl items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentLightboxPhoto.url}
              onTouchStart={e=>{swipe.current=[e.touches[0].clientX,e.touches[0].clientY]}}
              onTouchEnd={e=>{
                const dx=e.changedTouches[0].clientX-swipe.current[0];
                if(Math.abs(dx)>Math.max(55,Math.abs(e.changedTouches[0].clientY-swipe.current[1]))) {
                  setLightboxIndex((lightboxIndex+(dx<0?1:-1)+visiblePhotos.length)%visiblePhotos.length);
                }
              }}
              alt={currentLightboxPhoto.caption || "Photo"}
              className="max-h-[75vh] max-w-full rounded-xl object-contain"
            />
          </div>

          <div className="mt-4 flex items-center gap-4">
            <Button
              size="icon"
              variant="secondary"
              onClick={() =>
                setLightboxIndex(
                  (lightboxIndex - 1 + visiblePhotos.length) %
                    visiblePhotos.length
                )
              }
            >
              <ChevronLeft />
            </Button>
            <div className="text-center">
              {currentLightboxPhoto.caption && (
                <p className="font-hand text-xl">
                  {currentLightboxPhoto.caption}
                </p>
              )}
              <span className="text-xs text-white/70">
                {lightboxIndex + 1} / {visiblePhotos.length}
              </span>
            </div>
            <Button
              size="icon"
              variant="secondary"
              onClick={() =>
                setLightboxIndex((lightboxIndex + 1) % visiblePhotos.length)
              }
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}

      {/* New Album Modal */}
      <Dialog open={albumOpen} onOpenChange={setAlbumOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Tạo Album Ảnh Mới" : "Create Photo Album"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Gom những bức ảnh cùng chuyến đi hoặc sự kiện vào chung một album."
                : "Group photos from trips, dates, or celebrations."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveAlbum} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={albumAuthor}
              onChange={setAlbumAuthor}
              label={locale === "vi" ? "Người tạo" : "Created by"}
            />
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tên Album *" : "Album Title *"}</Label>
              <Input
                required
                value={albumTitle}
                onChange={(e) => setAlbumTitle(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Ngày kỷ niệm" : "Album Date"}</Label>
              <Input
                type="date"
                value={albumDate}
                onChange={(e) => setAlbumDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Mô tả" : "Description"}</Label>
              <Textarea
                rows={2}
                value={albumDesc}
                onChange={(e) => setAlbumDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Tạo Album" : "Create Album"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upload Photos Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Tải Ảnh Lên Sổ Lưu Niệm" : "Upload Photos"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Có thể chọn nhiều ảnh cùng lúc và gắn vào album, sự kiện hoặc trang nhật ký."
                : "Select multiple photos and link them to an album, event, or journal entry."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePhotos} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={photoAuthor}
              onChange={setPhotoAuthor}
              label={locale === "vi" ? "Người tải lên" : "Uploaded by"}
            />

            <MediaUploader
              folder="albums"
              multiple
              existingUrls={uploadedBatch.map((f) => f.url)}
              onUploaded={(files) =>
                setUploadedBatch((prev) => [...prev, ...files])
              }
              onRemoveUrl={(u) =>
                setUploadedBatch((prev) => prev.filter((f) => f.url !== u))
              }
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Chọn Album" : "Album"}</Label>
                <select
                  value={targetAlbumId}
                  onChange={(e) => setTargetAlbumId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">
                    {locale === "vi" ? "Chung (Không thuộc album riêng)" : "General"}
                  </option>
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày chụp" : "Date Taken"}</Label>
                <Input
                  type="date"
                  value={takenDate}
                  onChange={(e) => setTakenDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Chú thích viết tay" : "Caption"}</Label>
              <Input
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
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
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Gắn Trang nhật ký" : "Linked Journal"}
                </Label>
                <select
                  value={relatedJournalId}
                  onChange={(e) => setRelatedJournalId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-xs"
                >
                  <option value="">—</option>
                  {journals.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Thẻ (Tags)" : "Tags"}</Label>
              <Input
                value={photoTags}
                onChange={(e) => setPhotoTags(e.target.value)}
                placeholder="đà lạt, sinh nhật"
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu ảnh" : "Save Photos"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Memory Highlight Modal */}
      <Dialog open={memoryOpen} onOpenChange={setMemoryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Lưu Câu chuyện Kỷ niệm" : "Save Highlight Memory"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Kỷ niệm sẽ hiển thị trên Bảng lưu niệm và có thể gắn với Địa điểm hay Người thân."
                : "Memories appear on your Dashboard and can link to Places or Important People."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveMemory} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={memAuthor}
              onChange={setMemAuthor}
              label={locale === "vi" ? "Người kể" : "Recorded by"}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
                <Input
                  required
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày *" : "Date *"}</Label>
                <Input
                  type="date"
                  required
                  value={memDate}
                  onChange={(e) => setMemDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Địa điểm" : "Location"}</Label>
              <Input
                value={memLocation}
                onChange={(e) => setMemLocation(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Câu chuyện" : "Story"}</Label>
              <Textarea
                rows={3}
                value={memStory}
                onChange={(e) => setMemStory(e.target.value)}
              />
              <Stickers add={symbol=>setMemStory(text=>text+symbol)} />
            </div>
            <MediaUploader
              folder="memories"
              existingUrls={memCover ? [memCover] : []}
              onUploaded={(files) => {
                if (files[0]?.url) setMemCover(files[0].url);
              }}
              onRemoveUrl={() => setMemCover("")}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu kỷ niệm" : "Save Memory"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
