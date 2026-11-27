import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans, Noto_Serif } from "next/font/google";
import "./globals.css";

const notoSans = Noto_Sans({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

const notoSerif = Noto_Serif({
  variable: "--font-serif",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Hệ thống Bầu cử & Kiểm phiếu cấp Thôn",
  description:
    "Ứng dụng hỗ trợ tổ chức bầu cử Trưởng thôn và Ban Thanh tra nhân dân theo Luật Thực hiện dân chủ ở cơ sở, Nghị định 59/2023/NĐ-CP và Nghị định 185/2026/NĐ-CP.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${notoSans.variable} ${notoSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F4F6F9] font-sans text-[#0F2C59] selection:bg-[#E0ECFA] selection:text-[#0F2C59]">
        {children}
      </body>
    </html>
  );
}
