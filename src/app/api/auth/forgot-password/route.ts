import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { email?: string; redirectTo?: string };
  const email = body.email?.trim().toLowerCase();

  if (!email) {
    return NextResponse.json(
      { error: "Vui lòng nhập email tài khoản." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      mode: "local",
      ok: true,
      message:
        "Chế độ Local/Offline: Vui lòng liên hệ Quản trị viên cấp Xã hoặc Quản trị thôn để cấp lại mật khẩu.",
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Không thể kết nối Supabase." }, { status: 500 });
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: body.redirectTo,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    mode: "supabase",
    ok: true,
    message:
      "Đã gửi email hướng dẫn đặt lại mật khẩu. Vui lòng kiểm tra hộp thư đến (hoặc Spam).",
  });
}
