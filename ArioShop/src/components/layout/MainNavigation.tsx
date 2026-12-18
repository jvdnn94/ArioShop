
import Link from "next/link";

const navigationItems = [
  {
    title: "خانه",
    href: "/",
  },
  {
    title: "فروشگاه",
    href: "/products",
  },
  {
    title: "موبایل",
    href: "/categories/mobile",
  },
  {
    title: "لپ‌تاپ",
    href: "/categories/laptop",
  },
  {
    title: "لوازم جانبی",
    href: "/categories/accessories",
  },
];

export default function MainNavigation() {
  return (
    <nav className="w-full bg-white border-b border-border">
      <div className="max-w-[1280px] mx-auto px-4 md:px-6">

        <div className="flex items-center justify-between gap-6">

          {/* Navigation Links */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">

            {navigationItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 px-4 py-4 text-sm font-medium text-text-secondary hover:text-primary hover:bg-primary-light/50 transition-colors"
              >
                {item.title}
              </Link>
            ))}

          </div>

          {/* Special Offers */}
          <Link
            href="/products?sort=discount"
            className="hidden md:flex shrink-0 items-center gap-2 text-sm font-semibold text-success hover:opacity-80 transition-opacity"
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>

            پیشنهادهای ویژه
          </Link>

        </div>

      </div>
    </nav>
  );
}
