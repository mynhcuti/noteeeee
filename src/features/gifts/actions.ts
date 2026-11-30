"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  logWorkspaceActivity,
  requireWorkspaceContext,
} from "@/lib/workspace/server";

/* ---------------- MODULE 13: GIFT WISHLIST & HISTORY ---------------- */

const wishlistSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  recipientProfileId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1500).optional(),
  imageUrl: z.string().trim().optional(),
  productUrl: z.string().trim().optional(),
  estimatedPrice: z.number().nonnegative().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  occasion: z.string().trim().max(100).optional(),
  status: z
    .enum(["wished", "planned", "reserved", "purchased", "archived"])
    .default("wished"),
  notes: z.string().trim().max(1500).optional(),
});

export async function saveWishlistItemAction(
  input: z.infer<typeof wishlistSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = wishlistSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid wishlist item",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    recipient_profile_id: d.recipientProfileId ?? null,
    name: d.name,
    description: d.description || null,
    image_url: d.imageUrl || null,
    product_url: d.productUrl || null,
    estimated_price:
      d.estimatedPrice !== null && d.estimatedPrice !== undefined
        ? Math.round(d.estimatedPrice * 100) / 100
        : null,
    currency: ctx.workspace.default_currency,
    priority: d.priority,
    occasion: d.occasion || null,
    status: d.status,
    notes: d.notes || null,
  };

  const { error } = d.id
    ? await supabase
        .from("gift_wishlist")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("gift_wishlist").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/gifts");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteWishlistItemAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("gift_wishlist")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/gifts");
  revalidatePath("/dashboard");
  return { ok: true };
}

const giftHistorySchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  giverProfileId: z.string().uuid().nullable().optional(),
  recipientProfileId: z.string().uuid().nullable().optional(),
  wishlistItemId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(160),
  occasion: z.string().trim().max(100).optional(),
  givenDate: z.string().trim().optional(),
  actualPrice: z.number().nonnegative().nullable().optional(),
  photoUrl: z.string().trim().optional(),
  notes: z.string().trim().max(1500).optional(),
  status: z.enum(["idea", "purchased", "wrapped", "given"]).default("given"),
});

export async function saveGiftHistoryAction(
  input: z.infer<typeof giftHistorySchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = giftHistorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid gift record",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    giver_profile_id: d.giverProfileId ?? d.authorProfileId,
    recipient_profile_id: d.recipientProfileId ?? null,
    wishlist_item_id: d.wishlistItemId ?? null,
    name: d.name,
    occasion: d.occasion || null,
    given_date: d.givenDate || null,
    actual_price:
      d.actualPrice !== null && d.actualPrice !== undefined
        ? Math.round(d.actualPrice * 100) / 100
        : null,
    currency: ctx.workspace.default_currency,
    photo_url: d.photoUrl || null,
    notes: d.notes || null,
    status: d.status,
  };

  const { error } = d.id
    ? await supabase
        .from("gifts")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("gifts").insert(row);

  if (error) return { ok: false, error: error.message };

  if (d.wishlistItemId) {
    await supabase
      .from("gift_wishlist")
      .update({ status: "purchased" })
      .eq("id", d.wishlistItemId)
      .eq("workspace_id", ctx.workspace.id);
  }

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "gift",
    action: d.id ? "updated" : "created",
    summary: `Recorded gift: ${d.name}`,
  });

  revalidatePath("/gifts");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function deleteGiftHistoryAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("gifts")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/gifts");
  return { ok: true };
}

/* ---------------- MODULE 17: BUDGET MANAGER ---------------- */

const budgetSchema = z.object({
  authorProfileId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60),
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
  plannedAmount: z.number().nonnegative(),
  notes: z.string().trim().max(500).optional(),
});

export async function upsertBudgetAction(input: z.infer<typeof budgetSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid budget",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from("budgets").upsert(
    {
      workspace_id: ctx.workspace.id,
      author_profile_id: d.authorProfileId,
      name: d.name,
      category: d.category,
      period_month: d.periodMonth,
      planned_amount: Math.round(d.plannedAmount * 100) / 100,
      currency: ctx.workspace.default_currency,
      notes: d.notes || null,
    },
    { onConflict: "workspace_id,category,period_month" }
  );

  if (error) return { ok: false, error: error.message };
  revalidatePath("/budget");
  return { ok: true };
}

const expenseSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  paidByProfileId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(60),
  actualAmount: z.number().nonnegative(),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentNotes: z.string().trim().max(1000).optional(),
});

export async function saveExpenseAction(input: z.infer<typeof expenseSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid expense",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    paid_by_profile_id: d.paidByProfileId ?? d.authorProfileId,
    title: d.title,
    category: d.category,
    actual_amount: Math.round(d.actualAmount * 100) / 100,
    currency: ctx.workspace.default_currency,
    expense_date: d.expenseDate,
    payment_notes: d.paymentNotes || null,
  };

  const { error } = d.id
    ? await supabase
        .from("expenses")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("expenses").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/budget");
  return { ok: true };
}

export async function deleteExpenseAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/budget");
  return { ok: true };
}
