import { NextResponse } from "next/server";
import { getAuthenticatedServerUser } from "@/lib/supabase/auth-guard";

export async function GET() {
  const { mode, user } = await getAuthenticatedServerUser();
  return NextResponse.json({
    mode,
    authenticated: Boolean(user),
    user,
  });
}
