import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      mode: "local",
      villages: [
        {
          id: "local-an-trach",
          slug: "an-trach",
          code: "AN_TRACH",
          name: "Thôn An Trạch",
          commune: "Xã Hòa Tiến",
          province: "Thành phố Đà Nẵng",
          status: "active",
        },
      ],
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ mode: "local", villages: [] });
  }

  const { data, error } = await supabase
    .from("villages")
    .select("id, slug, code, name, commune, province, status, created_at")
    .eq("status", "active")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    mode: "supabase",
    villages: data ?? [],
  });
}
