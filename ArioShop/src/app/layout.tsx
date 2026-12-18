
import type { Metadata } from "next";
import "./globals.css";

import Header from "@/components/layout/Header";
import MainNavigation from "@/components/layout/MainNavigation";
import Footer from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: {
    default: "آریوشاپ | فروشگاه اینترنتی",
    template: "%s | آریوشاپ",
  },
  description: "فروشگاه اینترنتی آریوشاپ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body className="flex min-h-screen flex-col">
        <Header />
        <MainNavigation />

        <main className="flex-1">
          {children}
        </main>

        <Footer />
      </body>
    </html>
  );
}
