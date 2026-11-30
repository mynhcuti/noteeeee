"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Clock,
  Coffee,
  Edit3,
  HeartHandshake,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ConfirmationStatus,
  FoodPreferenceRecord,
  FoodRecordType,
  FoodSentiment,
  LifestyleRecord,
  LifestyleRecordType,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  deleteFoodPreferenceAction,
  deleteLifestyleRecordAction,
  saveFoodPreferenceAction,
  saveLifestyleRecordAction,
} from "@/features/profile/actions";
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
  Switch,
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
  VerificationBadge,
} from "@/components/scrapbook/primitives";

const FOOD_TYPES: Array<{ id: FoodRecordType; vi: string; en: string }> = [
  { id: "favorite_dish", vi: "Món ăn yêu thích", en: "Favorite Dish" },
  { id: "disliked_dish", vi: "Món không thích", en: "Disliked Dish" },
  { id: "favorite_drink", vi: "Đồ uống yêu thích", en: "Favorite Drink" },
  { id: "favorite_snack", vi: "Đồ ăn vặt", en: "Favorite Snack" },
  { id: "restaurant", vi: "Quán ăn / Nhà hàng", en: "Restaurant of Interest" },
  { id: "eating_preference", vi: "Thói quen ăn uống", en: "Eating Preference" },
  { id: "restriction", vi: "Lưu ý ăn kiêng / Dị ứng tự nguyện", en: "Dietary Restriction" },
];

export function FoodLifestyleView({
  profiles,
  activeProfileId,
  foods,
  lifestyles,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  foods: FoodPreferenceRecord[];
  lifestyles: LifestyleRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [search, setSearch] = useState("");
  const [foodTypeFilter, setFoodTypeFilter] = useState("all");

  // Food modal
  const [foodOpen, setFoodOpen] = useState(false);
  const [editingFood, setEditingFood] = useState<FoodPreferenceRecord | null>(
    null
  );
  const [foodAuthor, setFoodAuthor] = useState(defaultAuthor);
  const [foodName, setFoodName] = useState("");
  const [foodType, setFoodType] = useState<FoodRecordType>("favorite_dish");
  const [sentiment, setSentiment] = useState<FoodSentiment>("love");
  const [reason, setReason] = useState("");
  const [locationOrBrand, setLocationOrBrand] = useState("");
  const [confirmationStatus, setConfirmationStatus] =
    useState<ConfirmationStatus>("confirmed");
  const [isSensitiveHealth, setIsSensitiveHealth] = useState(false);

  // Lifestyle modal
  const [lifeOpen, setLifeOpen] = useState(false);
  const [editingLife, setEditingLife] = useState<LifestyleRecord | null>(null);
  const [lifeAuthor, setLifeAuthor] = useState(defaultAuthor);
  const [lifeTitle, setLifeTitle] = useState("");
  const [lifeType, setLifeType] = useState<LifestyleRecordType>("daily_habit");
  const [timeOfDay, setTimeOfDay] = useState("");
  const [lifeDesc, setLifeDesc] = useState("");
  const [lifeSensitive, setLifeSensitive] = useState(false);

  const openFoodModal = (item?: FoodPreferenceRecord) => {
    if (item) {
      setEditingFood(item);
      setFoodAuthor(item.author_profile_id || defaultAuthor);
      setFoodName(item.name);
      setFoodType(item.record_type);
      setSentiment(item.sentiment);
      setReason(item.reason ?? "");
      setLocationOrBrand(item.location_or_brand ?? "");
      setConfirmationStatus(item.confirmation_status);
      setIsSensitiveHealth(item.is_sensitive_health_note);
    } else {
      setEditingFood(null);
      setFoodAuthor(defaultAuthor);
      setFoodName("");
      setFoodType("favorite_dish");
      setSentiment("love");
      setReason("");
      setLocationOrBrand("");
      setConfirmationStatus("confirmed");
      setIsSensitiveHealth(false);
    }
    setFoodOpen(true);
  };

  const openLifeModal = (item?: LifestyleRecord) => {
    if (item) {
      setEditingLife(item);
      setLifeAuthor(item.author_profile_id || defaultAuthor);
      setLifeTitle(item.title);
      setLifeType(item.record_type);
      setTimeOfDay(item.time_of_day ?? "");
      setLifeDesc(item.description);
      setLifeSensitive(item.is_sensitive);
    } else {
      setEditingLife(null);
      setLifeAuthor(defaultAuthor);
      setLifeTitle("");
      setLifeType("daily_habit");
      setTimeOfDay("");
      setLifeDesc("");
      setLifeSensitive(false);
    }
    setLifeOpen(true);
  };

  const submitFood = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveFoodPreferenceAction({
        id: editingFood?.id,
        authorProfileId: foodAuthor,
        name: foodName,
        recordType: foodType,
        sentiment,
        reason,
        isSensitiveHealthNote: isSensitiveHealth,
        confirmationStatus,
        locationOrBrand,
        tags: [],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu mục ẩm thực!" : "Saved food note!");
      setFoodOpen(false);
      router.refresh();
    });
  };

  const submitLife = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveLifestyleRecordAction({
        id: editingLife?.id,
        authorProfileId: lifeAuthor,
        title: lifeTitle,
        recordType: lifeType,
        timeOfDay,
        description: lifeDesc,
        isSensitive: lifeSensitive,
        tags: [],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu nếp sinh hoạt!" : "Saved lifestyle note!");
      setLifeOpen(false);
      router.refresh();
    });
  };

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      if (foodTypeFilter !== "all" && f.record_type !== foodTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.reason ?? "").toLowerCase().includes(q) ||
        (f.location_or_brand ?? "").toLowerCase().includes(q)
      );
    });
  }, [foods, foodTypeFilter, search]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Ẩm thực & Lối sống" : "Food & Lifestyle"}
        title={
          locale === "vi"
            ? "Khẩu vị, Món ngon & Nhịp sống hằng ngày"
            : "Food Preferences & Daily Lifestyle"
        }
        subtitle={
          locale === "vi"
            ? "Ghi nhớ món cô ấy mê, quán quen, lý do thích hoặc không thích, và những thói quen thường nhật."
            : "Track favorite dishes, drinks, disliked ingredients, restaurants of interest, and daily routines."
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => openLifeModal()}>
              <Clock />
              <span>
                {locale === "vi" ? "Thêm thói quen" : "Add Routine"}
              </span>
            </Button>
            <Button onClick={() => openFoodModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm món / đồ uống" : "Add Food / Drink"}</span>
            </Button>
          </>
        }
      />

      {/* Sensitivity & Non-Medical Notice */}
      <div className="rounded-2xl border border-border bg-cream/65 px-4 py-3 text-xs text-muted-foreground flex items-start gap-2.5">
        <ShieldAlert className="size-4 text-primary shrink-0 mt-0.5" />
        <span>
          {locale === "vi"
            ? "Lưu ý: Các ghi chú về dị ứng hoặc hạn chế ăn uống là thông tin cá nhân tự nguyện để hai bạn chăm sóc nhau chu đáo hơn, không thay thế tư vấn y tế chuyên môn."
            : "Note: Voluntarily recorded food restrictions or wellness notes are treated as sensitive personal context and are never interpreted as medical advice."}
        </span>
      </div>

      <Tabs defaultValue="food">
        <TabsList>
          <TabsTrigger value="food">
            <Utensils className="size-4" />
            <span>
              {locale === "vi" ? "Ẩm thực & Đồ uống" : "Food & Drinks"} ({foods.length})
            </span>
          </TabsTrigger>
          <TabsTrigger value="lifestyle">
            <Coffee className="size-4" />
            <span>
              {locale === "vi" ? "Thói quen & Lối sống" : "Habits & Routines"} (
              {lifestyles.length})
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="food" className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Tìm món ăn, trà sữa, quán quen..."
                    : "Search dishes, drinks, restaurants..."
                }
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={foodTypeFilter === "all" ? "default" : "outline"}
                onClick={() => setFoodTypeFilter("all")}
              >
                {locale === "vi" ? "Tất cả" : "All"}
              </Button>
              {FOOD_TYPES.map((ft) => (
                <Button
                  key={ft.id}
                  size="sm"
                  variant={foodTypeFilter === ft.id ? "default" : "outline"}
                  onClick={() => setFoodTypeFilter(ft.id)}
                >
                  {locale === "vi" ? ft.vi : ft.en}
                </Button>
              ))}
            </div>
          </div>

          {filteredFoods.length === 0 ? (
            <ScrapbookEmptyState
              icon={Utensils}
              title={
                locale === "vi"
                  ? "Chưa có ghi chú ẩm thực nào"
                  : "No food preferences saved yet"
              }
              description={
                locale === "vi"
                  ? "Lưu lại món cô ấy thích, lượng đường đá khi gọi nước, hoặc nguyên liệu cô ấy không ăn được."
                  : "Save favorite dishes, drink orders, disliked ingredients, and why she likes or dislikes them."
              }
              action={
                <Button onClick={() => openFoodModal()}>
                  <Plus />
                  <span>{locale === "vi" ? "Thêm mục đầu tiên" : "Add Food Note"}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredFoods.map((f) => {
                const isDislike =
                  f.record_type === "disliked_dish" ||
                  f.record_type === "restriction" ||
                  f.sentiment === "dislike" ||
                  f.sentiment === "avoid";
                return (
                  <PaperNoteCard
                    key={f.id}
                    paperStyle={isDislike ? "sticky_cream" : "sticky_pink"}
                    className="flex flex-col justify-between gap-3"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={isDislike ? "destructive" : "outline"}>
                          {
                            FOOD_TYPES.find((t) => t.id === f.record_type)?.[
                              locale
                            ]
                          }
                        </Badge>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => openFoodModal(f)}
                          >
                            <Edit3 className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            onClick={() => {
                              startTransition(async () => {
                                await deleteFoodPreferenceAction(f.id);
                                router.refresh();
                              });
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>

                      <h3 className="font-serif text-lg font-semibold text-foreground">
                        {f.name}
                      </h3>

                      {f.location_or_brand && (
                        <p className="text-xs font-medium text-primary">
                          {f.location_or_brand}
                        </p>
                      )}

                      {f.reason && (
                        <p className="text-sm text-muted-foreground whitespace-pre-line">
                          <span className="font-medium text-foreground">
                            {locale === "vi" ? "Lý do: " : "Why: "}
                          </span>
                          {f.reason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <VerificationBadge
                          status={f.confirmation_status}
                          locale={locale}
                        />
                        {f.is_sensitive_health_note && (
                          <Badge variant="cream">
                            {locale === "vi" ? "Lưu ý nhạy cảm" : "Sensitive note"}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end border-t border-border/50 pt-2.5">
                      <AuthorBadge
                        profileId={f.author_profile_id}
                        profiles={profiles}
                      />
                    </div>
                  </PaperNoteCard>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="lifestyle" className="flex flex-col gap-4">
          {lifestyles.length === 0 ? (
            <ScrapbookEmptyState
              icon={HeartHandshake}
              title={
                locale === "vi"
                  ? "Chưa có thói quen hay nhịp sinh hoạt nào"
                  : "No lifestyle routines recorded yet"
              }
              description={
                locale === "vi"
                  ? "Ghi lại giờ ngủ, thói quen buổi sáng, hoặc những điều giúp ngày của cô ấy nhẹ nhàng hơn."
                  : "Record morning routines, daily habits, and lifestyle preferences."
              }
              action={
                <Button onClick={() => openLifeModal()}>
                  <Plus />
                  <span>{locale === "vi" ? "Thêm thói quen" : "Add Routine"}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lifestyles.map((l) => (
                <PaperNoteCard
                  key={l.id}
                  paperStyle="lined"
                  className="flex flex-col justify-between gap-3"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary">{l.record_type}</Badge>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => openLifeModal(l)}
                        >
                          <Edit3 className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            startTransition(async () => {
                              await deleteLifestyleRecordAction(l.id);
                              router.refresh();
                            });
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-foreground">
                      {l.title}
                    </h3>
                    {l.time_of_day && (
                      <span className="text-xs font-medium text-primary">
                        {l.time_of_day}
                      </span>
                    )}
                    <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">
                      {l.description}
                    </p>
                  </div>
                  <div className="flex justify-end border-t border-border/50 pt-2.5">
                    <AuthorBadge
                      profileId={l.author_profile_id}
                      profiles={profiles}
                    />
                  </div>
                </PaperNoteCard>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Food Dialog */}
      <Dialog open={foodOpen} onOpenChange={setFoodOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingFood
                ? locale === "vi"
                  ? "Chỉnh sửa ghi chú ẩm thực"
                  : "Edit Food Preference"
                : locale === "vi"
                  ? "Thêm món ăn / đồ uống"
                  : "Add Food or Drink"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Ghi lại món ăn kèm lý do vì sao cô ấy thích hoặc không thích."
                : "Record dishes, drinks, or voluntary restrictions and why."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitFood} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={foodAuthor}
              onChange={setFoodAuthor}
              label={locale === "vi" ? "Người ghi nhận" : "Recorded by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Phân loại" : "Category"}</Label>
                <select
                  value={foodType}
                  onChange={(e) => setFoodType(e.target.value as FoodRecordType)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {FOOD_TYPES.map((ft) => (
                    <option key={ft.id} value={ft.id}>
                      {locale === "vi" ? ft.vi : ft.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Cảm nhận" : "Sentiment"}</Label>
                <select
                  value={sentiment}
                  onChange={(e) =>
                    setSentiment(e.target.value as FoodSentiment)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="love">
                    {locale === "vi" ? "Rất mê ♥" : "Loves it"}
                  </option>
                  <option value="like">
                    {locale === "vi" ? "Thích" : "Likes"}
                  </option>
                  <option value="neutral">
                    {locale === "vi" ? "Bình thường" : "Neutral"}
                  </option>
                  <option value="dislike">
                    {locale === "vi" ? "Không thích" : "Dislikes"}
                  </option>
                  <option value="avoid">
                    {locale === "vi" ? "Tránh hoàn toàn" : "Strictly avoids"}
                  </option>
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi"
                  ? "Tên món / Đồ uống / Quán *"
                  : "Dish / Drink / Place Name *"}
              </Label>
              <Input
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Ví dụ: Matcha Latte ít ngọt sữa yến mạch"
                    : "e.g. Iced Oat Matcha Latte (less sweet)"
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Quán / Thương hiệu" : "Restaurant / Brand"}
                </Label>
                <Input
                  value={locationOrBrand}
                  onChange={(e) => setLocationOrBrand(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Mức xác thực" : "Verification"}
                </Label>
                <select
                  value={confirmationStatus}
                  onChange={(e) =>
                    setConfirmationStatus(e.target.value as ConfirmationStatus)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="confirmed">
                    {locale === "vi" ? "Đã xác nhận" : "Confirmed"}
                  </option>
                  <option value="expressed">
                    {locale === "vi" ? "Cô ấy chia sẻ" : "Expressed"}
                  </option>
                  <option value="observation">
                    {locale === "vi" ? "Quan sát" : "Observation"}
                  </option>
                  <option value="unverified">
                    {locale === "vi" ? "Chưa kiểm chứng" : "Unverified"}
                  </option>
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi"
                  ? "Lý do thích / không thích hoặc cách gọi món"
                  : "Why liked/disliked or ordering notes"}
              </Label>
              <Textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5">
              <span className="text-xs text-foreground">
                {locale === "vi"
                  ? "Đánh dấu là lưu ý nhạy cảm (dị ứng / sức khỏe tự nguyện)"
                  : "Mark as sensitive voluntary dietary note"}
              </span>
              <Switch
                checked={isSensitiveHealth}
                onCheckedChange={setIsSensitiveHealth}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFoodOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu lại" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Lifestyle Dialog */}
      <Dialog open={lifeOpen} onOpenChange={setLifeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi"
                ? "Ghi chú Thói quen & Lối sống"
                : "Habit & Lifestyle Note"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Lưu lại lịch sinh hoạt và những thói quen thường ngày."
                : "Record daily habits, routines, and lifestyle notes."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitLife} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={lifeAuthor}
              onChange={setLifeAuthor}
              label={locale === "vi" ? "Người ghi nhận" : "Recorded by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Loại ghi chú" : "Type"}</Label>
                <select
                  value={lifeType}
                  onChange={(e) =>
                    setLifeType(e.target.value as LifestyleRecordType)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="daily_habit">
                    {locale === "vi" ? "Thói quen hằng ngày" : "Daily Habit"}
                  </option>
                  <option value="routine">
                    {locale === "vi" ? "Lịch trình quen thuộc" : "Routine"}
                  </option>
                  <option value="sleep_rest">
                    {locale === "vi" ? "Giấc ngủ & Nghỉ ngơi" : "Sleep & Rest"}
                  </option>
                  <option value="lifestyle_note">
                    {locale === "vi" ? "Lối sống chung" : "Lifestyle Note"}
                  </option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Khung giờ (tùy chọn)" : "Time of Day"}
                </Label>
                <Input
                  value={timeOfDay}
                  onChange={(e) => setTimeOfDay(e.target.value)}
                  placeholder={locale === "vi" ? "Buổi sáng / 22:30" : "Morning / 10:30 PM"}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
              <Input
                required
                value={lifeTitle}
                onChange={(e) => setLifeTitle(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Nội dung chi tiết *" : "Details *"}</Label>
              <Textarea
                required
                rows={3}
                value={lifeDesc}
                onChange={(e) => setLifeDesc(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLifeOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu thói quen" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
