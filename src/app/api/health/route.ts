import { NextResponse } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return NextResponse.json({
      ok: true,
      mode: "local",
      timestamp: new Date().toISOString(),
    });
  }

  const { url, anonKey, serviceRoleKey } = getSupabaseEnv();
  const admin = createSupabaseAdminClient();

  let villagesCheck = "missing_service_key";
  let profilesCheck = "missing_service_key";

  if (admin) {
    const vRes = await admin.from("villages").select("id").limit(1);
    villagesCheck = vRes.error
      ? `error: ${vRes.error.message || vRes.error.code || "unknown"}`
      : `ok (${vRes.data?.length ?? 0} rows sampled)`;

    const pRes = await admin.from("profiles").select("id").limit(1);
    profilesCheck = pRes.error
      ? `error: ${pRes.error.message || pRes.error.code || "unknown"}`
      : `ok (${pRes.data?.length ?? 0} rows sampled)`;
  }

  return NextResponse.json({
    ok: villagesCheck.startsWith("ok") && profilesCheck.startsWith("ok"),
    mode: "supabase",
    supabaseUrl: url,
    hasAnonKey: Boolean(anonKey),
    hasServiceRoleKey: Boolean(serviceRoleKey),
    villagesCheck,
    profilesCheck,
    timestamp: new Date().toISOString(),
  });
}
