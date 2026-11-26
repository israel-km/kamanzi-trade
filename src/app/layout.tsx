import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kamanzi Trade — Your Marketplace, Your Convenience.", template: "%s | Kamanzi Trade" },
  description:
    "Shop clothes, shoes, electronics, bags, beauty products and household items online in Uganda. Pay with MTN Mobile Money or Airtel Money and get delivery to your door.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#121212",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
