
import Link from "next/link";

const quickLinks = [
  { title: "صفحه اصلی", href: "/" },
  { title: "فروشگاه", href: "/products" },
  { title: "سبد خرید", href: "/cart" },
  { title: "حساب کاربری", href: "/account" },
];

const supportLinks = [
  { title: "پیگیری سفارش", href: "/account/orders" },
  { title: "راهنمای خرید", href: "/help" },
  { title: "سؤالات متداول", href: "/faq" },
  { title: "تماس با ما", href: "/contact" },
];

export default function Footer() {
  return (
    <footer className="bg-[#0F172A] text-white mt-16">

      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">

        {/* Footer Main */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">

          {/* Brand */}
          <div className="lg:col-span-2 space-y-4">

            <Link href="/" className="inline-flex flex-col">
              <span className="text-2xl font-extrabold text-white">
                آریوشاپ
              </span>

              <span className="text-xs text-slate-400">
                تجربه خرید هوشمندانه
              </span>
            </Link>

            <p className="max-w-md text-sm leading-7 text-slate-400">
              آریوشاپ، فروشگاه تخصصی محصولات دیجیتال و لوازم
              الکترونیکی؛ با هدف فراهم کردن تجربه‌ای ساده،
              مطمئن و هوشمندانه برای خرید آنلاین.
            </p>

          </div>

          {/* Quick Links */}
          <div className="space-y-5">

            <h3 className="text-base font-semibold">
              دسترسی سریع
            </h3>

            <ul className="space-y-3">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-sm text-slate-400 hover:text-white transition-colors"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>

          </div>

          {/* Customer Support */}
          <div className="space-y-5">

            <h3 className="text-base font-semibold">
              خدمات مشتریان
            </h3>

            <ul className="space-y-3">
              {supportLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-sm text-slate-400 hover:text-white transition-colors"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>

          </div>

        </div>

        {/* Copyright */}
        <div className="mt-12 pt-6 border-t border-slate-700">

          <p className="text-center text-xs text-slate-500">
            © تمامی حقوق این وب‌سایت متعلق به آریوشاپ است.
          </p>

        </div>

      </div>

    </footer>
  );
}
