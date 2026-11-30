import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeStorageFileName } from "@/lib/utils/format";
import { checkRateLimit } from "@/lib/security/crypto";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "application/pdf",
  "text/plain",
]);

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED_FOLDERS = new Set([
  "profiles",
  "journal",
  "albums",
  "notes",
  "gifts",
  "capsules",
  "places",
  "memories",
  "general",
]);

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase Storage is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rate = checkRateLimit(`upload:${user.id}`, 40, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many uploads. Please wait ${rate.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership?.workspace_id) {
    return NextResponse.json(
      { error: "Workspace onboarding required before uploading files." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const file = formData.get("file");
  const rawFolder = String(formData.get("folder") || "general");
  const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "general";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      {
        error: `Unsupported file type (${file.type || "unknown"}). Allowed: JPEG, PNG, WebP, GIF, AVIF, PDF, TXT.`,
      },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File size must be between 1 byte and 15 MB." },
      { status: 400 }
    );
  }

  const safeName = sanitizeStorageFileName(file.name);
  const storagePath = `${membership.workspace_id}/${folder}/${safeName}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from("scrapbook-media")
    .upload(storagePath, arrayBuffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: uploadError.message || "Failed to upload file to storage." },
      { status: 500 }
    );
  }

  const proxyUrl = `/api/storage/file?path=${encodeURIComponent(storagePath)}`;

  return NextResponse.json({
    ok: true,
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    storagePath,
    url: proxyUrl,
  });
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase Storage is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership?.workspace_id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    storagePath?: string;
  } | null;
  const storagePath = body?.storagePath ?? "";

  if (
    !storagePath ||
    storagePath.includes("..") ||
    !storagePath.startsWith(`${membership.workspace_id}/`)
  ) {
    return NextResponse.json(
      { error: "Invalid storage path ownership." },
      { status: 403 }
    );
  }

  const { error } = await supabase.storage
    .from("scrapbook-media")
    .remove([storagePath]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
