import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSoloProfile } from "@/lib/roles";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  return NextResponse.json({ session: data });
}

/** PATCH: optional session_note after solo claim swipe. */
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_child, is_solo")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !isSoloProfile(profile)) {
    return NextResponse.json(
      { error: "Only solo accounts can set session notes" },
      { status: 403 },
    );
  }

  const body = (await request.json()) as { session_note?: string | null };
  const raw = body.session_note;
  const note =
    raw == null || String(raw).trim() === ""
      ? null
      : String(raw).trim().slice(0, 32);

  const { data: existing, error: loadError } = await supabase
    .from("sessions")
    .select("id, user_id, ended_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadError || !existing) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (!existing.ended_at) {
    return NextResponse.json(
      { error: "Session must be ended before adding a note" },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("sessions")
    .update({ session_note: note })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    const hint = /session_note|column/i.test(error.message)
      ? " Run scripts/migrate_solo_challenge.sql in the Supabase SQL Editor."
      : "";
    return NextResponse.json(
      { error: `${error.message}${hint}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ session: data });
}
