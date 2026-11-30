"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  AlertCircle,
  ExternalLink,
  Gift,
  History,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  GiftHistoryStatus,
  GiftRecord,
  GiftWishlistRecord,
  GiftWishlistStatus,
  PriorityLevel,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  deleteGiftHistoryAction,
  deleteWishlistItemAction,
  saveGiftHistoryAction,
  saveWishlistItemAction,
} from "./actions";
import {
  findPossibleDuplicateGifts,
  formatCurrency,
  formatLocalizedDate,
  sumDecimalAmounts,
} from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

export function GiftsView({
  profiles,
  activeProfileId,
  defaultCurrency,
  wishlist,
  gifts,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  defaultCurrency: string;
  wishlist: GiftWishlistRecord[];
  gifts: GiftRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [occasionFilter, setOccasionFilter] = useState("all");

  // Wishlist modal
  const [wishOpen, setWishOpen] = useState(false);
  const [wishAuthor, setWishAuthor] = useState(defaultAuthor);
  const [wishName, setWishName] = useState("");
  const [wishPrice, setWishPrice] = useState("");
  const [wishUrl, setWishUrl] = useState("");
  const [wishOccasion, setWishOccasion] = useState("");
  const [wishPriority, setWishPriority] = useState<PriorityLevel>("medium");
  const [wishStatus, setWishStatus] = useState<GiftWishlistStatus>("wished");
  const [wishImage, setWishImage] = useState("");
  const [wishNotes, setWishNotes] = useState("");

  // Gift History modal
  const [histOpen, setHistOpen] = useState(false);
  const [histAuthor, setHistAuthor] = useState(defaultAuthor);
  const [histWishlistId, setHistWishlistId] = useState("");
  const [histName, setHistName] = useState("");
  const [histOccasion, setHistOccasion] = useState("");
  const [histDate, setHistDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [histPrice, setHistPrice] = useState("");
  const [histStatus, setHistStatus] = useState<GiftHistoryStatus>("given");
  const [histPhoto, setHistPhoto] = useState("");
  const [histNotes, setHistNotes] = useState("");

  const occasions = useMemo(() => {
    const s = new Set<string>();
    wishlist.forEach((w) => w.occasion && s.add(w.occasion));
    gifts.forEach((g) => g.occasion && s.add(g.occasion));
    return Array.from(s);
  }, [wishlist, gifts]);

  const liveDuplicates = useMemo(
    () => findPossibleDuplicateGifts(wishName, gifts),
    [wishName, gifts]
  );

  const estimatedWishlistTotal = sumDecimalAmounts(
    wishlist
      .filter((w) => w.status === "wished" || w.status === "planned")
      .map((w) => w.estimated_price)
  );
  const actualGiftSpendTotal = sumDecimalAmounts(
    gifts.map((g) => g.actual_price)
  );

  const handleSaveWish = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveWishlistItemAction({
        authorProfileId: wishAuthor,
        name: wishName,
        estimatedPrice: wishPrice.trim() ? Number.parseFloat(wishPrice) : null,
        productUrl: wishUrl,
        occasion: wishOccasion,
        priority: wishPriority,
        status: wishStatus,
        imageUrl: wishImage,
        notes: wishNotes,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã thêm vào Wishlist!" : "Added to Wishlist!");
      setWishOpen(false);
      setWishName("");
      setWishPrice("");
      router.refresh();
    });
  };

  const handleSaveHist = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveGiftHistoryAction({
        authorProfileId: histAuthor,
        wishlistItemId: histWishlistId || null,
        name: histName,
        occasion: histOccasion,
        givenDate: histDate,
        actualPrice: histPrice.trim() ? Number.parseFloat(histPrice) : null,
        status: histStatus,
        photoUrl: histPhoto,
        notes: histNotes,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu lịch sử quà tặng!" : "Gift recorded!");
      setHistOpen(false);
      setHistName("");
      setHistPrice("");
      setHistWishlistId("");
      router.refresh();
    });
  };

  const filteredWishlist =
    occasionFilter === "all"
      ? wishlist
      : wishlist.filter((w) => w.occasion === occasionFilter);

  const filteredHistory =
    occasionFilter === "all"
      ? gifts
      : gifts.filter((g) => g.occasion === occasionFilter);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Quà Tặng & Trí Tuệ Gợi Ý" : "Gift Intelligence"}
        title={
          locale === "vi"
            ? "Wishlist Quà Tặng & Lịch Sử Trao Tặng"
            : "Gift Wishlist & Gift History"
        }
        subtitle={
          locale === "vi"
            ? "So sánh danh sách mong ước với những món quà đã từng tặng để tránh trùng lặp (dựa trên dữ liệu đã lưu)."
            : "Manage gift ideas, record past gifts, and detect possible overlaps based on your stored records."
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setHistOpen(true)}>
              <History />
              <span>
                {locale === "vi" ? "Ghi quà đã tặng" : "Record Given Gift"}
              </span>
            </Button>
            <Button onClick={() => setWishOpen(true)}>
              <Plus />
              <span>{locale === "vi" ? "Thêm vào Wishlist" : "Add Wishlist Item"}</span>
            </Button>
          </>
        }
      />

      {/* Gift Intelligence Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <PaperNoteCard paperStyle="sticky_pink">
          <div className="text-xs text-muted-foreground">
            {locale === "vi"
              ? "Tổng dự kiến Wishlist đang chờ (Ước tính)"
              : "Estimated Pending Wishlist"}
          </div>
          <div className="font-serif text-2xl font-bold text-primary mt-1">
            {formatCurrency(estimatedWishlistTotal, defaultCurrency, locale)}
          </div>
        </PaperNoteCard>
        <PaperNoteCard paperStyle="sticky_cream">
          <div className="text-xs text-muted-foreground">
            {locale === "vi"
              ? "Tổng chi thực tế các món quà đã lưu"
              : "Recorded Actual Gift Spend"}
          </div>
          <div className="font-serif text-2xl font-bold text-foreground mt-1">
            {formatCurrency(actualGiftSpendTotal, defaultCurrency, locale)}
          </div>
        </PaperNoteCard>
        <PaperNoteCard paperStyle="plain">
          <div className="text-xs text-muted-foreground flex items-center gap-1">
            <Sparkles className="size-3.5 text-primary" />
            <span>
              {locale === "vi" ? "Kiểm tra trùng lặp thông minh" : "Overlap Check"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {locale === "vi"
              ? `Đối chiếu tự động trên ${gifts.length} món quà đã lưu (chỉ kiểm chứng trong phạm vi hồ sơ hiện có).`
              : `Compares wishlist items against ${gifts.length} recorded gifts in your database.`}
          </p>
        </PaperNoteCard>
      </div>

      {occasions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={occasionFilter === "all" ? "default" : "outline"}
            onClick={() => setOccasionFilter("all")}
          >
            {locale === "vi" ? "Mọi dịp lễ" : "All Occasions"}
          </Button>
          {occasions.map((occ) => (
            <Button
              key={occ}
              size="sm"
              variant={occasionFilter === occ ? "default" : "outline"}
              onClick={() => setOccasionFilter(occ)}
            >
              {occ}
            </Button>
          ))}
        </div>
      )}

      <Tabs defaultValue="wishlist">
        <TabsList>
          <TabsTrigger value="wishlist">
            <Gift className="size-4" />
            <span>Wishlist ({filteredWishlist.length})</span>
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="size-4" />
            <span>
              {locale === "vi" ? "Lịch sử đã tặng" : "Gift History"} (
              {filteredHistory.length})
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="wishlist">
          {filteredWishlist.length === 0 ? (
            <ScrapbookEmptyState
              icon={Gift}
              title={
                locale === "vi"
                  ? "Wishlist đang trống"
                  : "No gift wishlist items yet"
              }
              description={
                locale === "vi"
                  ? "Ghi lại món đồ cô ấy vô tình nhắc đến hoặc đường link sản phẩm yêu thích."
                  : "Save gift ideas, product links, occasions, and estimated prices."
              }
              action={
                <Button onClick={() => setWishOpen(true)}>
                  <Plus />
                  <span>{locale === "vi" ? "Thêm món quà" : "Add Item"}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredWishlist.map((w) => {
                const possibleDups = findPossibleDuplicateGifts(w.name, gifts);
                return (
                  <PaperNoteCard
                    key={w.id}
                    paperStyle="plain"
                    className="flex flex-col justify-between gap-3"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="secondary">{w.status}</Badge>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="cream"
                            onClick={() => {
                              setHistWishlistId(w.id);
                              setHistName(w.name);
                              setHistOccasion(w.occasion ?? "");
                              setHistPrice(
                                w.estimated_price !== null
                                  ? String(w.estimated_price)
                                  : ""
                              );
                              setHistOpen(true);
                            }}
                          >
                            {locale === "vi" ? "Đánh dấu đã tặng" : "Mark Given"}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            onClick={() => {
                              startTransition(async () => {
                                await deleteWishlistItemAction(w.id);
                                router.refresh();
                              });
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>

                      {w.image_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={w.image_url}
                          alt={w.name}
                          loading="lazy"
                          className="aspect-video w-full rounded-xl object-cover border border-border"
                        />
                      )}

                      <h3 className="font-serif text-lg font-semibold">
                        {w.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {w.estimated_price !== null && (
                          <span className="font-semibold text-primary">
                            ~{formatCurrency(w.estimated_price, w.currency, locale)}
                          </span>
                        )}
                        {w.occasion && (
                          <Badge variant="outline">{w.occasion}</Badge>
                        )}
                      </div>

                      {possibleDups.length > 0 && (
                        <div className="rounded-xl border border-amber-300 bg-cream/80 p-2.5 text-xs text-foreground flex items-start gap-2">
                          <AlertCircle className="size-4 text-amber-700 shrink-0 mt-0.5" />
                          <span>
                            {locale === "vi"
                              ? `Có thể tương tự món đã tặng trước đây: ${possibleDups
                                  .map((d) => d.name)
                                  .join(", ")}`
                              : `Possible overlap with recorded gift: ${possibleDups
                                  .map((d) => d.name)
                                  .join(", ")}`}
                          </span>
                        </div>
                      )}

                      {w.product_url && (
                        <a
                          href={w.product_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <ExternalLink className="size-3" />
                          <span>
                            {locale === "vi" ? "Xem sản phẩm" : "Product Link"}
                          </span>
                        </a>
                      )}
                      {w.notes && (
                        <p className="text-xs text-muted-foreground">{w.notes}</p>
                      )}
                    </div>

                    <div className="flex justify-end border-t border-border/60 pt-2">
                      <AuthorBadge
                        profileId={w.author_profile_id}
                        profiles={profiles}
                      />
                    </div>
                  </PaperNoteCard>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history">
          {filteredHistory.length === 0 ? (
            <ScrapbookEmptyState
              icon={History}
              title={
                locale === "vi"
                  ? "Chưa lưu lịch sử quà tặng nào"
                  : "No past gifts recorded yet"
              }
              description={
                locale === "vi"
                  ? "Ghi lại những món quà hai bạn đã trao nhau theo từng dịp lễ."
                  : "Keep a memory log of gifts given and received."
              }
              action={
                <Button onClick={() => setHistOpen(true)}>
                  <Plus />
                  <span>{locale === "vi" ? "Ghi món quà đầu tiên" : "Record Gift"}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredHistory.map((g) => (
                <PaperNoteCard
                  key={g.id}
                  paperStyle="sticky_cream"
                  className="flex flex-col justify-between gap-3"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">{g.status}</Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          startTransition(async () => {
                            await deleteGiftHistoryAction(g.id);
                            router.refresh();
                          });
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                    {g.photo_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={g.photo_url}
                        alt={g.name}
                        loading="lazy"
                        className="aspect-video w-full rounded-xl object-cover border border-border"
                      />
                    )}
                    <h3 className="font-serif text-lg font-semibold">{g.name}</h3>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {g.actual_price !== null && (
                        <span className="font-semibold text-primary">
                          {formatCurrency(g.actual_price, g.currency, locale)}
                        </span>
                      )}
                      {g.given_date && (
                        <span className="text-muted-foreground">
                          {formatLocalizedDate(g.given_date, locale)}
                        </span>
                      )}
                      {g.occasion && <Badge variant="secondary">{g.occasion}</Badge>}
                    </div>
                    {g.notes && (
                      <p className="text-xs text-muted-foreground">{g.notes}</p>
                    )}
                  </div>
                  <div className="flex justify-end border-t border-border/60 pt-2">
                    <AuthorBadge
                      profileId={g.author_profile_id}
                      profiles={profiles}
                    />
                  </div>
                </PaperNoteCard>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Wishlist Dialog */}
      <Dialog open={wishOpen} onOpenChange={setWishOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Thêm vào Gift Wishlist" : "Add to Gift Wishlist"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Hệ thống sẽ kiểm tra đối chiếu với lịch sử quà đã lưu ngay khi bạn gõ tên."
                : "Checks recorded gift history for possible duplicates as you type."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveWish} className="flex flex-col gap-3.5">
            <ProfileAttributionSelect
              profiles={profiles}
              value={wishAuthor}
              onChange={setWishAuthor}
              label={locale === "vi" ? "Người thêm" : "Added by"}
            />
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tên món quà *" : "Gift Name *"}</Label>
              <Input
                required
                value={wishName}
                onChange={(e) => setWishName(e.target.value)}
              />
              {liveDuplicates.length > 0 && (
                <p className="text-xs text-amber-700">
                  ⚠{" "}
                  {locale === "vi"
                    ? `Tương tự món đã ghi nhận trong lịch sử: ${liveDuplicates
                        .map((d) => d.name)
                        .join(", ")}`
                    : `Similar to recorded gift: ${liveDuplicates
                        .map((d) => d.name)
                        .join(", ")}`}
                </p>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? `Giá ước tính (${defaultCurrency})`
                    : `Est. Price (${defaultCurrency})`}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={wishPrice}
                  onChange={(e) => setWishPrice(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Dịp tặng" : "Occasion"}</Label>
                <Input
                  value={wishOccasion}
                  onChange={(e) => setWishOccasion(e.target.value)}
                  placeholder="Sinh nhật / 20-10"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Độ ưu tiên" : "Priority"}</Label>
                <select
                  value={wishPriority}
                  onChange={(e) =>
                    setWishPriority(e.target.value as PriorityLevel)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Product URL</Label>
                <Input
                  type="url"
                  value={wishUrl}
                  onChange={(e) => setWishUrl(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Trạng thái" : "Status"}</Label>
                <select
                  value={wishStatus}
                  onChange={(e) =>
                    setWishStatus(e.target.value as GiftWishlistStatus)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  <option value="wished">Wished</option>
                  <option value="planned">Planned</option>
                  <option value="reserved">Reserved</option>
                  <option value="purchased">Purchased</option>
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Ghi chú" : "Notes"}</Label>
              <Textarea
                rows={2}
                value={wishNotes}
                onChange={(e) => setWishNotes(e.target.value)}
              />
            </div>
            <MediaUploader
              folder="gifts"
              existingUrls={wishImage ? [wishImage] : []}
              onUploaded={(files) => {
                if (files[0]?.url) setWishImage(files[0].url);
              }}
              onRemoveUrl={() => setWishImage("")}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu vào Wishlist" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Gift History Dialog */}
      <Dialog open={histOpen} onOpenChange={setHistOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Ghi Nhận Quà Đã Tặng" : "Record Gift History"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Lưu lại món quà thực tế đã mua/tặng cùng ngày trao và giá thực tế."
                : "Record an actual gift given, date, occasion, and actual price."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveHist} className="flex flex-col gap-3.5">
            <ProfileAttributionSelect
              profiles={profiles}
              value={histAuthor}
              onChange={setHistAuthor}
              label={locale === "vi" ? "Người tặng / ghi nhận" : "Giver / Author"}
            />
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tên món quà *" : "Gift Name *"}</Label>
              <Input
                required
                value={histName}
                onChange={(e) => setHistName(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? `Giá thực tế (${defaultCurrency})`
                    : `Actual Price (${defaultCurrency})`}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={histPrice}
                  onChange={(e) => setHistPrice(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày tặng" : "Date"}</Label>
                <Input
                  type="date"
                  value={histDate}
                  onChange={(e) => setHistDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Trạng thái" : "Status"}</Label>
                <select
                  value={histStatus}
                  onChange={(e) =>
                    setHistStatus(e.target.value as GiftHistoryStatus)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  <option value="purchased">Purchased</option>
                  <option value="wrapped">Wrapped</option>
                  <option value="given">Given</option>
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Dịp tặng" : "Occasion"}</Label>
              <Input
                value={histOccasion}
                onChange={(e) => setHistOccasion(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Cảm nhận / Ghi chú" : "Notes"}</Label>
              <Textarea
                rows={2}
                value={histNotes}
                onChange={(e) => setHistNotes(e.target.value)}
              />
            </div>
            <MediaUploader
              folder="gifts"
              existingUrls={histPhoto ? [histPhoto] : []}
              onUploaded={(files) => {
                if (files[0]?.url) setHistPhoto(files[0].url);
              }}
              onRemoveUrl={() => setHistPhoto("")}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu lịch sử quà" : "Save Gift"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
