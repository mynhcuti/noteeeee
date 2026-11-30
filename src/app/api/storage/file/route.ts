import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Private authenticated media gateway.
 * Verifies workspace membership before issuing a short-lived signed redirect
 * so private Supabase Storage URLs stored in DB records never expire and are never public.
 */
export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return new NextResponse("Storage unconfigured", { status: 503 });
  }

  const storagePath = request.nextUrl.searchParams.get("path") ?? "";
  if (!storagePath || storagePath.includes("..")) {
    return new NextResponse("Invalid path", { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const workspacePrefix = storagePath.split("/")[0];
  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .eq("workspace_id", workspacePrefix)
    .maybeSingle();

  if (!membership?.workspace_id) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const { data, error } = await supabase.storage
    .from("scrapbook-media")
    .createSignedUrl(storagePath, 3600);

  if (error || !data?.signedUrl) {
    return new NextResponse("File not found", { status: 404 });
  }

  const response = NextResponse.redirect(data.signedUrl, 302);
  response.headers.set("Cache-Control", "private, max-age=1800");
  return response;
}
