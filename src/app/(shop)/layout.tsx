import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Logo } from "@/components/ui";
import { db } from "@/lib/db";
import { TAGLINE, telLink, whatsappLink } from "@/lib/format";
import { getSettings } from "@/lib/shop";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [settings, categories] = await Promise.all([
    getSettings(),
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const whatsapp = settings.whatsappNumber;

  return (
    <>
      <Header />
      <main className="container-page flex-1 py-4 sm:py-6">{children}</main>

      {whatsapp && (
        <a
          href={whatsappLink(whatsapp, "Hello Kamanzi Trade, I need help with…")}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          className="fixed right-4 bottom-4 z-30 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:scale-105"
        >
          <MessageCircle className="size-5" aria-hidden />
          <span className="hidden sm:inline">Need help?</span>
        </a>
      )}

      <footer className="mt-8 bg-ink text-neutral-300">
        <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo className="text-white" />
            <p className="mt-3 text-sm">{TAGLINE}</p>
            <p className="mt-2 text-sm text-neutral-400">
              Quality products delivered across Uganda. Pay safely with MTN Mobile Money or Airtel Money.
            </p>
          </div>
          <div>
            <p className="font-semibold text-white">Shop</p>
            <ul className="mt-3 grid grid-cols-1 gap-1.5 text-sm">
              {categories.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link className="hover:text-brand-400" href={`/products?category=${c.slug}`}>{c.name}</Link>
                </li>
              ))}
              <li><Link className="hover:text-brand-400" href="/products">All products</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white">My account</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              <li><Link className="hover:text-brand-400" href="/orders">Track my orders</Link></li>
              <li><Link className="hover:text-brand-400" href="/cart">Shopping cart</Link></li>
              <li><Link className="hover:text-brand-400" href="/account">Account &amp; addresses</Link></li>
              <li><Link className="hover:text-brand-400" href="/register">Create an account</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white">Need help?</p>
            <ul className="mt-3 space-y-2 text-sm">
              {whatsapp && (
                <li>
                  <a className="inline-flex items-center gap-2 hover:text-brand-400" href={whatsappLink(whatsapp)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-4" /> WhatsApp {whatsapp}
                  </a>
                </li>
              )}
              {settings.supportPhone && (
                <li>
                  <a className="inline-flex items-center gap-2 hover:text-brand-400" href={telLink(settings.supportPhone)}>
                    <Phone className="size-4" /> Call {settings.supportPhone}
                  </a>
                </li>
              )}
              <li className="text-neutral-400">We accept MTN Mobile Money and Airtel Money.</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-neutral-500">
          © {new Date().getFullYear()} Kamanzi Trade. All prices in Uganda Shillings (UGX).
        </div>
      </footer>
    </>
  );
}
