import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { BudgetView } from "@/features/budget/budget-view";
import type { BudgetRecord, ExpenseRecord } from "@/types/database";

export default async function BudgetPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const [{ data: budgets }, { data: expenses }] = await Promise.all([
    supabase
      .from("budgets")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("period_month", { ascending: false }),
    supabase
      .from("expenses")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("expense_date", { ascending: false }),
  ]);

  return (
    <BudgetView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      defaultCurrency={ctx.workspace.default_currency}
      budgets={(budgets ?? []) as BudgetRecord[]}
      expenses={(expenses ?? []) as ExpenseRecord[]}
    />
  );
}
