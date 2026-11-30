"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Loader2, PiggyBank, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import type {
  BudgetRecord,
  ExpenseRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  deleteExpenseAction,
  saveExpenseAction,
  upsertBudgetAction,
} from "@/features/gifts/actions";
import {
  formatCurrency,
  formatLocalizedDate,
  sumDecimalAmounts,
} from "@/lib/utils/format";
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

const EXPENSE_CATEGORIES = [
  { id: "dates", vi: "Hẹn hò & Ăn uống", en: "Dates & Dining" },
  { id: "gifts", vi: "Quà tặng", en: "Gifts" },
  { id: "trips", vi: "Du lịch", en: "Trips" },
  { id: "anniversaries", vi: "Kỷ niệm & Lễ", en: "Anniversaries" },
  { id: "general", vi: "Chi tiêu chung khác", en: "General Shared" },
];

export function BudgetView({
  profiles,
  activeProfileId,
  defaultCurrency,
  budgets,
  expenses,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  defaultCurrency: string;
  budgets: BudgetRecord[];
  expenses: ExpenseRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );

  // Budget Modal
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [bAuthor, setBAuthor] = useState(defaultAuthor);
  const [bCategory, setBCategory] = useState("dates");
  const [bAmount, setBAmount] = useState("");
  const [bNotes, setBNotes] = useState("");

  // Expense Modal
  const [expOpen, setExpOpen] = useState(false);
  const [eAuthor, setEAuthor] = useState(defaultAuthor);
  const [eTitle, setETitle] = useState("");
  const [eCategory, setECategory] = useState("dates");
  const [eAmount, setEAmount] = useState("");
  const [eDate, setEDate] = useState(new Date().toISOString().slice(0, 10));
  const [eNotes, setENotes] = useState("");

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.period_month === selectedMonth),
    [budgets, selectedMonth]
  );

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.expense_date.startsWith(selectedMonth)),
    [expenses, selectedMonth]
  );

  const totalPlanned = sumDecimalAmounts(
    monthBudgets.map((b) => b.planned_amount)
  );
  const totalActual = sumDecimalAmounts(
    monthExpenses.map((e) => e.actual_amount)
  );

  const categoryBreakdown = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => {
      const planned = sumDecimalAmounts(
        monthBudgets
          .filter((b) => b.category === cat.id)
          .map((b) => b.planned_amount)
      );
      const actual = sumDecimalAmounts(
        monthExpenses
          .filter((e) => e.category === cat.id)
          .map((e) => e.actual_amount)
      );
      return { ...cat, planned, actual };
    }).filter((row) => row.planned > 0 || row.actual > 0);
  }, [monthBudgets, monthExpenses]);

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertBudgetAction({
        authorProfileId: bAuthor,
        name: `${bCategory} (${selectedMonth})`,
        category: bCategory,
        periodMonth: selectedMonth,
        plannedAmount: Number.parseFloat(bAmount || "0"),
        notes: bNotes,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu ngân sách tháng!" : "Budget saved!");
      setBudgetOpen(false);
      setBAmount("");
      router.refresh();
    });
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveExpenseAction({
        authorProfileId: eAuthor,
        paidByProfileId: eAuthor,
        title: eTitle,
        category: eCategory,
        actualAmount: Number.parseFloat(eAmount || "0"),
        expenseDate: eDate,
        paymentNotes: eNotes,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã ghi nhận khoản chi!" : "Expense recorded!");
      setExpOpen(false);
      setETitle("");
      setEAmount("");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={
          locale === "vi"
            ? `Quản Lý Chi Tiêu (${defaultCurrency})`
            : `Budget Manager (${defaultCurrency})`
        }
        title={
          locale === "vi"
            ? "Ngân Sách Hẹn Hò & Chi Tiêu Thực Tế"
            : "Couple Budget & Expense Manager"
        }
        subtitle={
          locale === "vi"
            ? "Tách biệt rõ kế hoạch ngân sách và khoản chi thực tế đã phát sinh. Có thể đổi đơn vị tiền tệ trong Cài đặt."
            : "Planned budgets and actual recorded expenses are tracked separately with accurate decimal math."
        }
        actions={
          <>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-40"
            />
            <Button variant="secondary" onClick={() => setBudgetOpen(true)}>
              <PiggyBank />
              <span>{locale === "vi" ? "Đặt ngân sách" : "Set Budget"}</span>
            </Button>
            <Button onClick={() => setExpOpen(true)}>
              <Plus />
              <span>{locale === "vi" ? "Ghi khoản chi" : "Record Expense"}</span>
            </Button>
          </>
        }
      />

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <PaperNoteCard paperStyle="sticky_cream">
          <div className="text-xs text-muted-foreground">
            {locale === "vi"
              ? `Ngân sách dự kiến (${selectedMonth})`
              : `Planned Budget (${selectedMonth})`}
          </div>
          <div className="font-serif text-2xl font-bold mt-1">
            {formatCurrency(totalPlanned, defaultCurrency, locale)}
          </div>
        </PaperNoteCard>

        <PaperNoteCard paperStyle="sticky_pink">
          <div className="text-xs text-muted-foreground">
            {locale === "vi"
              ? `Chi tiêu thực tế (${selectedMonth})`
              : `Actual Spending (${selectedMonth})`}
          </div>
          <div className="font-serif text-2xl font-bold text-primary mt-1">
            {formatCurrency(totalActual, defaultCurrency, locale)}
          </div>
        </PaperNoteCard>

        <PaperNoteCard paperStyle="plain">
          <div className="text-xs text-muted-foreground">
            {locale === "vi" ? "Chênh lệch còn lại" : "Remaining Balance"}
          </div>
          <div
            className={`font-serif text-2xl font-bold mt-1 ${
              totalPlanned > 0 && totalActual > totalPlanned
                ? "text-destructive"
                : "text-foreground"
            }`}
          >
            {totalPlanned > 0
              ? formatCurrency(
                  sumDecimalAmounts([totalPlanned, -totalActual]),
                  defaultCurrency,
                  locale
                )
              : "—"}
          </div>
        </PaperNoteCard>
      </div>

      {/* Category Breakdown */}
      {categoryBreakdown.length > 0 && (
        <PaperNoteCard paperStyle="plain" className="flex flex-col gap-4">
          <h3 className="font-serif text-lg font-semibold">
            {locale === "vi"
              ? "Phân bổ theo danh mục"
              : "Category Breakdown & Budget Comparison"}
          </h3>
          <div className="flex flex-col gap-3">
            {categoryBreakdown.map((row) => {
              const pct =
                row.planned > 0
                  ? Math.min(100, Math.round((row.actual / row.planned) * 100))
                  : 100;
              return (
                <div key={row.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {locale === "vi" ? row.vi : row.en}
                    </span>
                    <span className="text-muted-foreground">
                      {formatCurrency(row.actual, defaultCurrency, locale)}
                      {row.planned > 0
                        ? ` / ${formatCurrency(row.planned, defaultCurrency, locale)}`
                        : ""}
                    </span>
                  </div>
                  <Progress value={pct} />
                </div>
              );
            })}
          </div>
        </PaperNoteCard>
      )}

      {/* Expenses List */}
      {monthExpenses.length === 0 ? (
        <ScrapbookEmptyState
          icon={Wallet}
          title={
            locale === "vi"
              ? `Chưa có khoản chi nào trong tháng ${selectedMonth}`
              : `No expenses recorded for ${selectedMonth}`
          }
          description={
            locale === "vi"
              ? "Đặt ngân sách hẹn hò hoặc ghi nhận các khoản chi tiêu thực tế."
              : "Set a monthly budget or record actual expenses."
          }
          action={
            <Button onClick={() => setExpOpen(true)}>
              <Plus />
              <span>{locale === "vi" ? "Ghi khoản chi đầu tiên" : "Add Expense"}</span>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {monthExpenses.map((ex) => (
            <PaperNoteCard
              key={ex.id}
              paperStyle="plain"
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3.5"
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{ex.category}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatLocalizedDate(ex.expense_date, locale)}
                  </span>
                </div>
                <div className="font-medium text-foreground">{ex.title}</div>
                {ex.payment_notes && (
                  <div className="text-xs text-muted-foreground">
                    {ex.payment_notes}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 self-end sm:self-center">
                <span className="font-serif text-lg font-bold text-primary">
                  {formatCurrency(ex.actual_amount, ex.currency, locale)}
                </span>
                <AuthorBadge
                  profileId={ex.author_profile_id}
                  profiles={profiles}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7 text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    startTransition(async () => {
                      await deleteExpenseAction(ex.id);
                      router.refresh();
                    });
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </PaperNoteCard>
          ))}
        </div>
      )}

      {/* Budget Dialog */}
      <Dialog open={budgetOpen} onOpenChange={setBudgetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "vi"
                ? `Thiết lập ngân sách (${selectedMonth})`
                : `Set Planned Budget (${selectedMonth})`}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Đặt hạn mức dự kiến cho từng hạng mục trong tháng."
                : "Set planned spending limits by category."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveBudget} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={bAuthor}
              onChange={setBAuthor}
              label={locale === "vi" ? "Người tạo" : "Created by"}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Danh mục" : "Category"}</Label>
                <select
                  value={bCategory}
                  onChange={(e) => setBCategory(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "vi" ? c.vi : c.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? `Số tiền dự kiến (${defaultCurrency}) *`
                    : `Planned Amount (${defaultCurrency}) *`}
                </Label>
                <Input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={bAmount}
                  onChange={(e) => setBAmount(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Ghi chú" : "Notes"}</Label>
              <Input
                value={bNotes}
                onChange={(e) => setBNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu ngân sách" : "Save Budget"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Expense Dialog */}
      <Dialog open={expOpen} onOpenChange={setExpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Ghi nhận khoản chi thực tế" : "Record Actual Expense"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Chỉ ghi các khoản đã thực sự chi trả."
                : "Record actual completed spending."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveExpense} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={eAuthor}
              onChange={setEAuthor}
              label={locale === "vi" ? "Người chi / ghi nhận" : "Paid / Recorded by"}
            />
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Nội dung khoản chi *" : "Title *"}</Label>
              <Input
                required
                value={eTitle}
                onChange={(e) => setETitle(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Danh mục" : "Category"}</Label>
                <select
                  value={eCategory}
                  onChange={(e) => setECategory(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-2.5 text-xs"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "vi" ? c.vi : c.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? `Số tiền (${defaultCurrency}) *`
                    : `Amount (${defaultCurrency}) *`}
                </Label>
                <Input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={eAmount}
                  onChange={(e) => setEAmount(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày chi *" : "Date *"}</Label>
                <Input
                  type="date"
                  required
                  value={eDate}
                  onChange={(e) => setEDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Ghi chú thanh toán" : "Notes"}</Label>
              <Textarea
                rows={2}
                value={eNotes}
                onChange={(e) => setENotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu khoản chi" : "Save Expense"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
