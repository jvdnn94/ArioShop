
import Link from "next/link";
import { Search, UserRound, ShoppingCart } from "lucide-react";

export default function Header() {
  return (
    <header className="w-full bg-white border-b border-border">
      <div className="max-w-7xl mx-auto px-4 md:px-6">
        <div className="min-h-20 flex items-center justify-between gap-6">
          {/* Brand */}
          <Link href="/" className="shrink-0 flex flex-col">
            <span className="text-2xl font-extrabold text-primary">
              آریوشاپ
            </span>

            <span className="text-[11px] text-text-secondary">
              تجربه خرید هوشمندانه
            </span>
          </Link>

          {/* Desktop Search */}
          <form
            action="/products"
            method="GET"
            className="hidden md:block flex-1 max-w-xl"
          >
            <div className="relative">
              <input
                type="search"
                name="q"
                placeholder="جستجوی محصولات، برندها و مدل‌ها..."
                className="w-full h-11 pr-11 pl-4 rounded-lg border border-border bg-background text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
              />

              <button
                type="submit"
                aria-label="جستجو"
                className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-text-secondary hover:text-primary transition-colors"
              >
                <Search size={21} strokeWidth={1.8} />
              </button>
            </div>
          </form>

          {/* User Actions */}
          <div className="flex items-center gap-4 md:gap-5">
            <Link
              href="/login"
              aria-label="ورود و ثبت‌نام"
              title="ورود و ثبت‌نام"
              className="text-foreground hover:text-primary transition-colors"
            >
              <UserRound size={23} strokeWidth={1.7} />
            </Link>

            <Link
              href="/cart"
              aria-label="سبد خرید"
              title="سبد خرید"
              className="relative text-foreground hover:text-primary transition-colors"
            >
              <ShoppingCart size={24} strokeWidth={1.7} />
            </Link>
          </div>
        </div>

        {/* Mobile Search */}
        <form action="/products" method="GET" className="md:hidden pb-4">
          <div className="relative">
            <input
              type="search"
              name="q"
              placeholder="جستجوی محصولات، برندها و مدل‌ها..."
              className="w-full h-11 pr-11 pl-4 rounded-lg border border-border bg-background text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
            />

            <button
              type="submit"
              aria-label="جستجو"
              className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-text-secondary hover:text-primary transition-colors"
            >
              <Search size={21} strokeWidth={1.8} />
            </button>
          </div>
        </form>
      </div>
    </header>
  );
}
