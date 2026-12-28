import { expect, type Page } from "@playwright/test";
import { biography, profileSettings, widgets, mobile } from "./personalization";
import { randomUUID } from "node:crypto";
import { verifySession } from "./session";
import { button, openPage, rowButton, submit, checkValue } from "./flow-utils";

type Flow = (page: Page, workspace: string, tag: string) => Promise<void>;

const photos: Flow = async (p, w, t) => {
  await openPage(p, w, "albums");
  const db = await verifySession(p);
  const d = p.getByRole("dialog");
  const caption = t + "-image";
  const logQuery = () =>
    db
      .from("activity_logs")
      .select("id")
      .eq("workspace_id", w)
      .eq("entity_type", "photo")
      .eq("summary", "Uploaded 1 photo(s)")
      .throwOnError();
  const before = (await logQuery()).data.map((x) => x.id);
  let path = "";
  try {
    await button(p, "Tải ảnh lên").click();
    await d
      .getByText("Chú thích viết tay", { exact: true })
      .locator("..")
      .locator("input")
      .fill(caption);
    const uploaded = p.waitForResponse(
      (r) =>
        r.url().includes("/api/storage/upload") &&
        r.request().method() === "POST",
    );
    await d.locator("input[type=file]").setInputFiles({
      name: t + ".png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    const response = await uploaded;
    expect(response.status()).toBe(200);
    const uploadedFile = await response.json();
    if (
      !uploadedFile.storagePath.startsWith(w + "/albums/") ||
      uploadedFile.fileName !== t + ".png"
    )
      throw Error("Unsafe storage path");
    path = uploadedFile.storagePath;
    const filename = path.split("/").pop()!;
    const fileExists = async () => {
      const listing = await db.storage
        .from("scrapbook-media")
        .list(w + "/albums", { search: filename });
      if (listing.error) throw listing.error;
      return listing.data.some((f) => f.name === filename);
    };
    expect(await fileExists()).toBe(true);
    await expect(d.locator("img").first()).toBeVisible();
    await submit(d);
    const { data: photo } = await db
      .from("photos")
      .select("id")
      .eq("workspace_id", w)
      .eq("caption", caption)
      .eq("storage_path", path)
      .single()
      .throwOnError();
    await openPage(p, w, "albums", true);
    await expect(p.locator("main").getByAltText(caption)).toBeVisible();
    expect(uploadedFile.url).toBe(
      "/api/storage/file?path=" + encodeURIComponent(path),
    );
    expect((await p.request.get(uploadedFile.url)).status()).toBe(200);
    await p.locator("main").getByAltText(caption).click();
    await button(p, "Slideshow").last().click();
    await button(p, "Pause").click();
    await button(p, "Slideshow")
      .last()
      .locator("..")
      .locator("button:has(.lucide-x)")
      .click();
    await rowButton(p, caption, "star").click();
    await checkValue(db, "photos", w, photo.id, "is_favorite", true);
    for (const action of ["archive", "rotate-ccw", "archive"]) {
      await rowButton(p, caption, action).click();
      const archived = action === "archive";
      await checkValue(db, "photos", w, photo.id, "is_archived", archived);
      await openPage(p, w, "albums", true);
      if (archived) await button(p, "Kho lưu trữ").click();
      await expect(p.getByText(caption, { exact: true })).toBeVisible();
    }
    await verifySession(p);
    await rowButton(p, caption, "trash-2").click();
    await expect(p.getByText(caption, { exact: true })).toHaveCount(0, {
      timeout: 15000,
    });
    await openPage(p, w, "albums", true);
    await button(p, "Kho lưu trữ").click();
    await expect(p.getByText(caption, { exact: true })).toHaveCount(0);
    const left = await db
      .from("photos")
      .select("id")
      .eq("workspace_id", w)
      .eq("id", photo.id)
      .throwOnError();
    expect(left.data).toHaveLength(0);
    expect(await fileExists()).toBe(false);
    path = "";
  } finally {
    await verifySession(p);
    if (path) {
      await db
        .from("photos")
        .delete()
        .eq("workspace_id", w)
        .eq("storage_path", path)
        .eq("caption", caption)
        .throwOnError();
      const result = await db.storage.from("scrapbook-media").remove([path]);
      if (result.error) throw result.error;
    }
    const added = (await logQuery()).data.filter((r) => !before.includes(r.id));
    if (added.length === 1)
      await db
        .from("activity_logs")
        .delete()
        .eq("workspace_id", w)
        .eq("id", added[0].id)
        .throwOnError();
    expect((await logQuery()).data.length).toBe(before.length);
  }
};

const budget: Flow = async (p, w, t) => {
  await openPage(p, w, "budget");
  const db = await verifySession(p);
  // The application upserts by month and category. Never overwrite existing rows.
  const existing = await db
    .from("budgets")
    .select("id")
    .eq("workspace_id", w)
    .eq("category", "dates")
    .throwOnError();
  expect(existing.data).toHaveLength(0);
  const d = p.getByRole("dialog");
  try {
    for (const amount of ["765432", "654321"]) {
      await button(p, "Đặt ngân sách").click();
      await d.locator("input[type=number]").fill(amount);
      await d.locator("input:not([type=number])").first().fill(t);
      await submit(d);
      await openPage(p, w, "budget", true);
      const row = await db
        .from("budgets")
        .select("planned_amount")
        .eq("workspace_id", w)
        .eq("notes", t)
        .single()
        .throwOnError();
      expect(Number(row.data.planned_amount)).toEqual(Number(amount));
      expect(
        (await p.locator("main").innerText()).replace(/[.,\s]/g, ""),
      ).toContain(amount);
    }
  } finally {
    await verifySession(p);
    await db
      .from("budgets")
      .delete()
      .eq("workspace_id", w)
      .eq("category", "dates")
      .eq("notes", t)
      .throwOnError();
  }
  await openPage(p, w, "budget", true);
  expect(
    (await p.locator("main").innerText()).replace(/[.,\s]/g, ""),
  ).not.toContain("654321");
};

const inbox: Flow = async (p, w, t) => {
  await openPage(p, w, "notifications");
  const db = await verifySession(p);
  const d = p.getByRole("dialog");
  try {
    await button(p, "Tạo lời nhắc").click();
    await d.locator("input[required]:not([type=datetime-local])").fill(t);
    await d.locator("input[type=datetime-local]").fill("2099-01-01T12:00");
    await submit(d);
    await openPage(p, w, "notifications", true);
    await db
      .from("reminder_rules")
      .select("id")
      .eq("workspace_id", w)
      .eq("title", t)
      .single()
      .throwOnError();
    await button(p, "Quét lời nhắc ngay").click();
    await expect(p.getByText(/Đã quét lịch trình .0 lời nhắc mới/)).toBeVisible(
      { timeout: 15000 },
    );
    const existing = await db
      .from("notifications")
      .select("id")
      .eq("workspace_id", w)
      .eq("is_read", false)
      .throwOnError();
    expect(existing.data).toHaveLength(0);
    // Insert a synthetic inbox item directly, with no external delivery.
    const item = await db
      .from("notifications")
      .insert({
        workspace_id: w,
        title: t + "-inbox",
        body: "E2E only",
        event_type: "custom",
      })
      .select("id")
      .single()
      .throwOnError();
    await openPage(p, w, "notifications", true);
    const card = p
      .getByRole("heading", { name: t + "-inbox", exact: true })
      .locator("../..");
    await card.getByRole("button", { name: "Đã đọc", exact: true }).click();
    await checkValue(db, "notifications", w, item.data.id, "is_read", true);
    await openPage(p, w, "notifications", true);
    await expect(
      card.getByRole("button", { name: "Đã đọc", exact: true }),
    ).toHaveCount(0);
    await card.locator("button:has(.lucide-x)").click();
    await checkValue(
      db,
      "notifications",
      w,
      item.data.id,
      "is_dismissed",
      true,
    );
    await openPage(p, w, "notifications", true);
    await expect(card).toHaveCount(0);
    const second = await db
      .from("notifications")
      .insert({
        workspace_id: w,
        title: t + "-inbox",
        body: "E2E bulk only",
        event_type: "custom",
      })
      .select("id")
      .single()
      .throwOnError();
    await openPage(p, w, "notifications", true);
    await button(p, "Đánh dấu đã đọc tất cả").click();
    await checkValue(db, "notifications", w, second.data.id, "is_read", true);
    await openPage(p, w, "notifications", true);
    await expect(button(p, "Đánh dấu đã đọc tất cả")).toHaveCount(0);
    await p.getByRole("tab", { name: /Nhật ký gửi/ }).click();
  } finally {
    await verifySession(p);
    for (const table of ["reminder_rules", "notifications"])
      await db
        .from(table)
        .delete()
        .eq("workspace_id", w)
        .eq("title", table === "notifications" ? t + "-inbox" : t)
        .throwOnError();
  }
};

const channels: Flow = async (p, w) => {
  await openPage(p, w, "notifications");
  const db = await verifySession(p);
  const original = (
    await db
      .from("notification_preferences")
      .select(
        "preferred_notify_time,timezone,reminder_intervals_days,email_recipient",
      )
      .eq("workspace_id", w)
      .single()
      .throwOnError()
  ).data;
  const tab = p.getByRole("tab", { name: /Kênh & Cấu hình/ });
  const time = p.locator("main input[type=time]");
  try {
    await tab.click();
    const initial = await time.inputValue();
    for (const value of [initial === "10:23" ? "11:34" : "10:23", initial]) {
      await time.fill(value);
      await button(p, "Lưu cấu hình").click();
      await expect(
        p.getByText("Đã lưu cài đặt thông báo!", { exact: true }),
      ).toBeVisible({ timeout: 15000 });
      await openPage(p, w, "notifications", true);
      await verifySession(p);
      await tab.click();
      await expect(time).toHaveValue(value);
    }
  } finally {
    await verifySession(p);
    await db
      .from("notification_preferences")
      .update(original)
      .eq("workspace_id", w)
      .throwOnError();
  }
};

const attachment: Flow = async (p, w, t) => {
  await openPage(p, w, "notes");
  const db = await verifySession(p);
  const d = p.getByRole("dialog");
  const title = t + "-file",
    file = t + ".txt";
  let path = "";
  try {
    await button(p, "Viết ghi chú mới").click();
    await d.locator("input[required]").first().fill(title);
    await d.locator("textarea").fill("E2E file");
    const response = p.waitForResponse(
      (r) =>
        r.url().includes("/api/storage/upload") &&
        r.request().method() === "POST",
    );
    await d
      .locator("input[type=file]")
      .setInputFiles({
        name: file,
        mimeType: "text/plain",
        buffer: Buffer.from(t),
      });
    const result = await (await response).json();
    if (
      !result.storagePath?.startsWith(w + "/notes/") ||
      result.fileName !== file
    )
      throw Error("Unsafe storage path");
    path = result.storagePath;
    await expect(d.getByText(file, { exact: true }).first()).toBeVisible();
    await submit(d);
    await openPage(p, w, "notes", true);
    const link = p.getByRole("link", { name: file, exact: true });
    await expect(link).toBeVisible();
    const href = await link.getAttribute("href");
    expect(href).toBe("/api/storage/file?path=" + encodeURIComponent(path));
    expect(await (await p.request.get(href!)).text()).toBe(t);
    await rowButton(p, file, "trash-2").click();
    await expect(link).toHaveCount(0, { timeout: 15000 });
    await openPage(p, w, "notes", true);
    await expect(link).toHaveCount(0);
    const files = await db.storage
      .from("scrapbook-media")
      .list(w + "/notes", { search: path.split("/").pop() });
    if (files.error) throw files.error;
    expect(files.data).toHaveLength(0);
    path = "";
  } finally {
    await verifySession(p);
    await db
      .from("notes")
      .delete()
      .eq("workspace_id", w)
      .eq("title", title)
      .throwOnError();
    await db
      .from("activity_logs")
      .delete()
      .eq("workspace_id", w)
      .like("summary", "%" + title + "%")
      .throwOnError();
    if (path) {
      const result = await db.storage.from("scrapbook-media").remove([path]);
      if (result.error) throw result.error;
    }
  }
};

const settings: Flow = async (p, w, t) => {
  await openPage(p, w, "settings");
  const db = await verifySession(p);
  const tagline = p
    .getByText("Tagline", { exact: true })
    .locator("..")
    .locator("input");
  const original = await tagline.inputValue();
  try {
    for (const value of [t, original]) {
      await tagline.fill(value);
      await button(p, "Lưu cài đặt").click();
      await expect(
        p.getByText("Đã cập nhật cài đặt chung!", { exact: true }),
      ).toBeVisible({ timeout: 15000 });
      await openPage(p, w, "settings", true);
      await expect(tagline).toHaveValue(value);
    }
  } finally {
    await verifySession(p);
    await db
      .from("workspaces")
      .update({ tagline: original })
      .eq("id", w)
      .eq("tagline", t)
      .throwOnError();
  }
  await button(p, "Matcha Latte").click();
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "matcha");
  await button(p, "Strawberry Milk").click();
  await p.getByRole("tab", { name: /Hai hồ sơ/ }).click();
  await p.getByRole("tab", { name: /Xuất dữ liệu/ }).click();
  const data = await (await p.request.get("/api/export?format=json")).json();
  expect(data.workspace.id === w).toBeTruthy();
  expect(data.relationshipProfiles).toHaveLength(2);
  expect(JSON.stringify(data)).not.toMatch(
    /note_passcode_hash|encrypted_api_key|locked_note_passcode_hash/,
  );
  expect(
    data.data.tasks.some((r: { title: string }) => r.title === t + "-task"),
  ).toBeTruthy();
  const csv = await p.request.get("/api/export?format=csv&dataset=tasks");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect((await csv.text()).includes(t + "-task")).toBeTruthy();
};

const daily: Flow = async (p, w, t) => {
  await openPage(p, w, "dashboard");
  const db = await verifySession(p);
  const message = t + "-daily";
  const entries = await db
    .from("journal_entries")
    .select("id")
    .eq("workspace_id", w)
    .contains("tags", ["daily-paws"])
    .throwOnError();
  expect(entries.data).toHaveLength(0);
  const form = p.locator(".daily textarea");
  const question = await p.locator(".daily h2").first().innerText();
  const logs = () =>
    db
      .from("activity_logs")
      .select("id")
      .eq("workspace_id", w)
      .eq("entity_type", "journal_entry")
      .in("summary", [
        "Wrote journal entry: " + question,
        "Updated journal entry: " + question,
      ])
      .throwOnError();
  const original = (await logs()).data.map((l) => l.id);
  try {
    for (const [mood, text] of [
      ["Vui", message],
      ["Bình yên", message + "-2"],
    ]) {
      await button(p, mood).click();
      await form.fill(text);
      await button(p, "Lưu vào nhật ký").click();
      await expect(
        p.getByText("Đã lưu vào nhật ký ♡", { exact: true }),
      ).toBeVisible({ timeout: 15000 });
      await openPage(p, w, "dashboard", true);
      await expect(form).toHaveValue(text);
      await expect(button(p, mood)).toHaveAttribute("aria-pressed", "true");
    }
    await button(p, "Nhớ cậu").click();
    await expect(
      p.getByText(/Kiểm tra thông báo trong ứng dụng/),
    ).toBeVisible();
  } finally {
    await verifySession(p);
    await db
      .from("journal_entries")
      .delete()
      .eq("workspace_id", w)
      .contains("tags", ["daily-paws"])
      .in("content", [message, message + "-2"])
      .throwOnError();
    for (const log of (await logs()).data.filter(
      (l) => !original.includes(l.id),
    )) {
      await db
        .from("activity_logs")
        .delete()
        .eq("workspace_id", w)
        .eq("id", log.id)
        .throwOnError();
    }
  }
};

const lockedNote: Flow = async (p, w, t) => {
  await openPage(p, w, "notes");
  const db = await verifySession(p);
  const d = p.getByRole("dialog");
  const hasCode = async () =>
    Boolean(
      (
        await db
          .from("workspaces")
          .select("locked_note_passcode_hash")
          .eq("id", w)
          .single()
          .throwOnError()
      ).data.locked_note_passcode_hash,
    );
  const hadCode = await hasCode();
  const code = randomUUID().slice(0, 8),
    title = t + "-private",
    body = "Locked-" + randomUUID();
  try {
    await button(p, "Viết ghi chú mới").click();
    await d.locator("input[required]").first().fill(title);
    await d.locator("textarea").fill(body);
    await d.getByText("Khóa bằng mật mã", { exact: true }).click();
    await d.locator("input[type=password]").fill(code);
    await submit(d);
    await button(p, "Khóa lại phiên xem").click();
    await expect(button(p, "Mở khóa để xem")).toBeVisible();
    await openPage(p, w, "notes", true);
    expect((await p.locator("main").innerText()).includes(body)).toBe(false);
    expect(
      (await (await p.request.get("/api/export")).text()).includes(body),
    ).toBe(false);
    await button(p, "Mở khóa để xem").click();
    await d.locator("input[type=password]").fill(code);
    await submit(d);
    await openPage(p, w, "notes", true);
    await expect(p.getByText(body, { exact: true })).toBeVisible();
    await rowButton(p, title, "trash-2").click();
    await expect(p.getByText(title, { exact: true })).toHaveCount(0);
  } finally {
    await verifySession(p);
    if (!hadCode) {
      await db
        .from("workspaces")
        .update({ locked_note_passcode_hash: null })
        .eq("id", w)
        .eq("name", "E2E-" + w)
        .throwOnError();
      expect(await hasCode()).toBe(false);
    }
    await db
      .from("notes")
      .delete()
      .eq("workspace_id", w)
      .eq("title", title)
      .throwOnError();
    await db
      .from("activity_logs")
      .delete()
      .eq("workspace_id", w)
      .like("summary", "%" + title + "%")
      .throwOnError();
  }
};

const readOnly: Flow = async (p, w, t) => {
  await openPage(p, w, "statistics");
  const completed = p
    .getByText("Công việc hoàn thành", { exact: true })
    .locator("..");
  await expect(completed).toContainText("1");
  const dates = p.locator("main input[type=date]");
  await dates.first().fill("2001-01-01");
  await dates.last().fill("2001-01-31");
  await expect(
    p.getByText(/Chưa có hoạt động nào trong khoảng thời gian này/),
  ).toBeVisible();
  await openPage(p, w, "search");
  await p.getByPlaceholder("Nhập từ khóa cần tìm...").fill(t + "-note");
  await p.getByPlaceholder("Nhập từ khóa cần tìm...").press("Enter");
  await expect(p.getByText(t + "-note", { exact: true }).first()).toBeVisible();
  await openPage(p, w, "ai-assistant");
  const db = await verifySession(p);
  const settings = await db
    .from("ai_provider_settings")
    .select("is_enabled")
    .eq("workspace_id", w)
    .single()
    .throwOnError();
  expect(settings.data.is_enabled).toBe(false);
  await button(p, "Cài đặt AI").click();
  await expect(
    p.getByRole("dialog").getByRole("switch").first(),
  ).toHaveAttribute("aria-checked", "false");
  await p.keyboard.press("Escape");
  await p.locator("main textarea").fill(t);
  await p.locator("main button:has(.lucide-send)").click();
  await expect(p.getByText(/AI Assistant is currently disabled/)).toBeVisible();
};

const sealed: Flow = async (p, w, t) => {
  await openPage(p, w, "memory-capsules");
  const db = await verifySession(p);
  const title = t + "-sealed",
    secret = "Letter-" + randomUUID();
  const d = p.getByRole("dialog");
  try {
    await button(p, "Niêm phong hộp mới").click();
    await d
      .locator("input[required]:not([type=datetime-local])")
      .first()
      .fill(title);
    await d.locator("input[type=datetime-local]").fill("2099-01-01T12:00");
    await d.locator("textarea[required]").fill(secret);
    await submit(d);
    await openPage(p, w, "memory-capsules", true);
    await expect(p.getByText(title, { exact: true })).toBeVisible();
    await expect(p.getByText(/Nội dung được khóa trên máy chủ/)).toBeVisible();
    await expect(button(p, "Mở niêm phong ngay ♥")).toHaveCount(0);
    expect((await p.content()).includes(secret)).toBe(false);
    await rowButton(p, title, "trash-2").click();
    await expect(p.getByText(title, { exact: true })).toHaveCount(0, {
      timeout: 15000,
    });
    await openPage(p, w, "memory-capsules", true);
    await expect(p.getByText(title, { exact: true })).toHaveCount(0);
  } finally {
    await verifySession(p);
    await db
      .from("memory_capsules")
      .delete()
      .eq("workspace_id", w)
      .eq("title", title)
      .throwOnError();
    await db
      .from("activity_logs")
      .delete()
      .eq("workspace_id", w)
      .like("summary", "%" + title + "%")
      .throwOnError();
  }
};

export const extras = [
  attachment,
  sealed,
  photos,
  budget,
  inbox,
  channels,
  settings,
  daily,
  lockedNote,
  readOnly,
  biography,
  profileSettings,
  widgets,
  mobile,
].map((run) => ({ name: run.name, run }));
