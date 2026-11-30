"use client";

import React, { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { BarChart3, Heart } from "lucide-react";
import type { SupportedLocale } from "@/types/database";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PageHeader,
  PaperNoteCard,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";

export interface RawTimestampRow {
  date: string;
}

export interface StatisticsProps {
  counts: {
    totalMemories: number;
    totalJournals: number;
    totalPhotos: number;
    totalMilestones: number;
    completedBucketItems: number;
    upcomingEventsCount: number;
    totalGifts: number;
    visitedPlaces: number;
    completedTasks: number;
  };
  activityDates: Array<{ type: string; date: string }>;
}

export function StatisticsView({ counts, activityDates }: StatisticsProps) {
  const locale = useLocale() as SupportedLocale;
  const currentYear = String(new Date().getFullYear());

  const [fromDate, setFromDate] = useState(`${currentYear}-01-01`);
  const [toDate, setToDate] = useState(`${currentYear}-12-31`);

  const monthlySeries = useMemo(() => {
    const filtered = activityDates.filter(
      (a) =>
        (!fromDate || a.date >= fromDate) && (!toDate || a.date <= toDate)
    );
    const map = new Map<string, number>();
    for (const row of filtered) {
      const ym = row.date.slice(0, 7);
      map.set(ym, (map.get(ym) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, total]) => ({ month, total }));
  }, [activityDates, fromDate, toDate]);

  const maxMonthVal = Math.max(1, ...monthlySeries.map((m) => m.total));

  const statCards = [
    {
      vi: "Kỷ niệm đã lưu",
      en: "Saved Memories",
      val: counts.totalMemories,
    },
    {
      vi: "Trang nhật ký",
      en: "Journal Entries",
      val: counts.totalJournals,
    },
    {
      vi: "Ảnh trong thư viện",
      en: "Uploaded Photos",
      val: counts.totalPhotos,
    },
    {
      vi: "Cột mốc tình yêu",
      en: "Timeline Milestones",
      val: counts.totalMilestones,
    },
    {
      vi: "Bucket List hoàn thành",
      en: "Bucket List Completed",
      val: counts.completedBucketItems,
    },
    {
      vi: "Ngày đặc biệt sắp tới",
      en: "Upcoming Events",
      val: counts.upcomingEventsCount,
    },
    {
      vi: "Quà tặng đã ghi nhận",
      en: "Recorded Gifts",
      val: counts.totalGifts,
    },
    {
      vi: "Địa điểm đã ghé thăm",
      en: "Places Visited",
      val: counts.visitedPlaces,
    },
    {
      vi: "Công việc hoàn thành",
      en: "Tasks Completed",
      val: counts.completedTasks,
    },
  ];

  const isAllEmpty = statCards.every((s) => s.val === 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Thống Kê & Nhìn Lại" : "Analytics & Recap"}
        title={
          locale === "vi"
            ? "Những Con Số Biết Kể Chuyện Tình Yêu"
            : "Memories Statistics & Yearly Recap"
        }
        subtitle={
          locale === "vi"
            ? "Mọi số liệu đều được tổng hợp trực tiếp từ cơ sở dữ liệu thực tế — không bao giờ tạo biểu đồ giả."
            : "Every metric is calculated directly from your real database records—zero fabricated chart data."
        }
      />

      {/* Metric Grid */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3">
        {statCards.map((sc, i) => (
          <PaperNoteCard
            key={sc.en}
            paperStyle={i % 3 === 0 ? "sticky_pink" : i % 3 === 1 ? "sticky_cream" : "plain"}
          >
            <div className="font-serif text-3xl font-bold text-primary">
              {sc.val}
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {locale === "vi" ? sc.vi : sc.en}
            </div>
          </PaperNoteCard>
        ))}
      </div>

      {/* Date Range Filter + Recap Chart */}
      <div className="scrapbook-card rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
              <Heart className="size-4 text-primary fill-current" />
              {locale === "vi"
                ? "Nhịp Độ Lưu Giữ Kỷ Niệm Theo Tháng"
                : "Monthly Memory & Journal Activity Recap"}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {locale === "vi"
                ? "Lọc theo khoảng thời gian để xem tổng kết tháng hoặc năm."
                : "Filter by date range for your monthly or yearly recap."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-1">
              <Label className="text-xs">
                {locale === "vi" ? "Từ ngày" : "From"}
              </Label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs">
                {locale === "vi" ? "Đến ngày" : "To"}
              </Label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>
        </div>

        {isAllEmpty || monthlySeries.length === 0 ? (
          <ScrapbookEmptyState
            icon={BarChart3}
            title={
              locale === "vi"
                ? "Chưa có hoạt động nào trong khoảng thời gian này"
                : "No recorded activity in this date range yet"
            }
            description={
              locale === "vi"
                ? "Khi hai bạn viết nhật ký, tải ảnh hoặc thêm cột mốc mới, biểu đồ tổng kết thực tế sẽ xuất hiện tại đây."
                : "As you add memories, journal entries, and milestones, your real monthly activity chart will appear here."
            }
          />
        ) : (
          <div className="flex items-end gap-3 pt-6 min-h-52 overflow-x-auto pb-2">
            {monthlySeries.map((item) => {
              const heightPct = Math.max(
                12,
                Math.round((item.total / maxMonthVal) * 160)
              );
              return (
                <div
                  key={item.month}
                  className="flex flex-col items-center gap-2 min-w-14"
                >
                  <span className="text-xs font-semibold text-primary">
                    {item.total}
                  </span>
                  <div
                    style={{ height: `${heightPct}px` }}
                    className="w-10 rounded-t-xl bg-primary-pink/85 border border-primary/30 transition-all"
                  />
                  <span className="text-[11px] text-muted-foreground">
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
