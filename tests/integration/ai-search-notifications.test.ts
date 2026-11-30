import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  buildGroundedSystemPrompt,
  retrieveGroundedWorkspaceContext,
} from "@/lib/ai/retrieval";
import { createAIProviderAdapter } from "@/lib/ai/providers";
import { dispatchWorkspaceNotification } from "@/lib/notifications/dispatcher";
import { runGlobalWorkspaceSearch } from "@/lib/search/server";
import type { SupabaseClient } from "@supabase/supabase-js";

function createMockSupabase(tableRows: Record<string, unknown[]>) {
  const filtersRecorded: Array<{ table: string; column: string; value: unknown }> = [];

  const buildQuery = (table: string) => {
    let rows = [...(tableRows[table] ?? [])] as Record<string, unknown>[];
    const chain = {
      select: () => chain,
      eq: (col: string, val: unknown) => {
        filtersRecorded.push({ table, column: col, value: val });
        rows = rows.filter((r) => r[col] === val);
        return chain;
      },
      in: () => chain,
      not: () => chain,
      or: () => chain,
      order: () => chain,
      limit: () => Promise.resolve({ data: rows, error: null }),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      insert: (payload: Record<string, unknown> | Record<string, unknown>[]) => {
        const item = Array.isArray(payload) ? payload[0] : payload;
        const created = { id: "new-id-1", ...item };
        tableRows[table] = [...(tableRows[table] ?? []), created];
        return {
          select: () => ({
            maybeSingle: () => Promise.resolve({ data: created, error: null }),
            single: () => Promise.resolve({ data: created, error: null }),
          }),
        };
      },
      upsert: (payload: Record<string, unknown>) => {
        tableRows[table] = [...(tableRows[table] ?? []), payload];
        return Promise.resolve({ data: payload, error: null });
      },
    };
    return chain;
  };

  return {
    client: { from: (t: string) => buildQuery(t) } as unknown as SupabaseClient,
    filtersRecorded,
    tableRows,
  };
}

describe("AI Grounded Retrieval, Action Proposals, Search & Notifications Integration", () => {
  it("retrieves grounded records, preserves confirmation_status, and strictly excludes locked notes", async () => {
    const wsId = "ws-1";
    const mock = createMockSupabase({
      preferences: [
        {
          id: "pref-1",
          workspace_id: wsId,
          name: "Hoa mẫu đơn hồng",
          category: "flowers",
          description: "Thích bó bằng giấy kraft",
          confirmation_status: "confirmed",
          rating: 5,
        },
        {
          id: "pref-2",
          workspace_id: wsId,
          name: "Nến thơm gỗ tuyết tùng",
          category: "fragrances",
          description: "Có vẻ thích khi đi ngang cửa hàng",
          confirmation_status: "observation",
        },
      ],
      notes: [
        {
          id: "note-open",
          workspace_id: wsId,
          title: "Ghi chú công khai",
          content: "Nhớ mua hoa mẫu đơn dịp kỷ niệm",
          category_name: "General",
          is_locked: false,
        },
        {
          id: "note-secret",
          workspace_id: wsId,
          title: "Bí mật cầu hôn",
          content: "Nhẫn kim cương cất trong ngăn kéo",
          category_name: "Secret",
          is_locked: true,
        },
      ],
    });

    const rag = await retrieveGroundedWorkspaceContext({
      supabase: mock.client,
      workspaceId: wsId,
      query: "hoa mẫu đơn",
      maxItems: 20,
      includeJournal: false,
    });

    expect(
      mock.filtersRecorded.some(
        (f) => f.table === "notes" && f.column === "is_locked" && f.value === false
      )
    ).toBe(true);
    expect(rag.formattedContext).toContain("Hoa mẫu đơn hồng");
    expect(rag.formattedContext).toContain("Status: confirmed");
    expect(rag.formattedContext).toContain("Status: observation");
    expect(rag.formattedContext).not.toContain("Nhẫn kim cương");

    const prompt = buildGroundedSystemPrompt(rag.formattedContext, "2026-11-27");
    expect(prompt).toContain("NEVER invent, guess, or fabricate");
  });

  it("parses AI provider responses with pending confirmation-gated action proposals", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      answer: "Theo mục Sở thích, cô ấy thích Hoa mẫu đơn hồng (đã xác nhận).",
                      proposed_action: {
                        type: "create_wishlist_item",
                        summary: "Thêm Bó hoa mẫu đơn hồng vào Wishlist",
                        payload: { title: "Bó hoa mẫu đơn hồng", estimatedPrice: 450000 },
                      },
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const adapter = createAIProviderAdapter("gemini");
    const result = await adapter.generateGroundedResponse({
      apiKey: "test-key",
      model: "gemini-2.5-flash",
      temperature: 0.2,
      systemPrompt: "sys",
      messages: [{ role: "user", content: "Cô ấy thích hoa gì?" }],
    });

    expect(result.answer).toContain("Hoa mẫu đơn hồng");
    expect(result.proposedAction?.status).toBe("pending");
    expect(result.proposedAction?.type).toBe("create_wishlist_item");
    fetchSpy.mockRestore();
  });

  it("prevents duplicate reminders via idempotency keys and logs unconfigured email channels transparently", async () => {
    const wsId = "ws-notif";
    const mock = createMockSupabase({
      notification_preferences: [
        {
          workspace_id: wsId,
          in_app_enabled: true,
          email_enabled: true,
          email_recipient: "couple@example.com",
          web_push_enabled: false,
        },
      ],
      notifications: [],
      email_delivery_logs: [],
    });

    const first = await dispatchWorkspaceNotification({
      supabase: mock.client,
      workspaceId: wsId,
      eventType: "anniversary",
      title: "Kỷ niệm 2 năm",
      body: "Còn 1 ngày nữa!",
      actionUrl: "/calendar",
      idempotencyKey: "event:anniv:2026-11-28:d1",
    });
    expect(first.createdNew).toBe(true);
    expect(mock.tableRows.notifications).toHaveLength(1);
    expect(
      (mock.tableRows.email_delivery_logs[0] as { status: string }).status
    ).toBe("skipped_unconfigured");

    // Second call with identical idempotency key must NOT create a duplicate
    const second = await dispatchWorkspaceNotification({
      supabase: mock.client,
      workspaceId: wsId,
      eventType: "anniversary",
      title: "Kỷ niệm 2 năm",
      body: "Còn 1 ngày nữa!",
      actionUrl: "/calendar",
      idempotencyKey: "event:anniv:2026-11-28:d1",
    });
    expect(second.createdNew).toBe(false);
    expect(mock.tableRows.notifications).toHaveLength(1);
  });

  it("filters global search results by tag and date range and verifies SQL RLS migration completeness", async () => {
    const wsId = "ws-search";
    const mock = createMockSupabase({
      preferences: [
        {
          id: "p1",
          workspace_id: wsId,
          name: "Matcha Latte",
          category: "drinks",
          description: "Oat milk",
          recorded_date: "2026-10-10",
          tags: ["coffee", "daily"],
        },
      ],
    });

    const found = await runGlobalWorkspaceSearch({
      supabase: mock.client,
      workspaceId: wsId,
      query: "Matcha",
      moduleFilter: "preferences",
      tagFilter: "coffee",
      dateFrom: "2026-01-01",
      dateTo: "2026-12-31",
    });
    expect(found).toHaveLength(1);

    const migrationSql = fs.readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/20261127000001_initial_schema.sql"
      ),
      "utf8"
    );
    expect(migrationSql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(migrationSql).toContain("public.is_workspace_member");
    expect(migrationSql).toContain("'scrapbook-media'");
  });
});
