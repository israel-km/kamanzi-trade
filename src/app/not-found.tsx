import Link from "next/link";
import { Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo />
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="max-w-sm text-sm text-neutral-600">The page you are looking for does not exist or may have been moved.</p>
      <div className="flex gap-2">
        <Link href="/" className="btn btn-primary">Go to homepage</Link>
        <Link href="/products" className="btn btn-outline">Browse products</Link>
      </div>
    </main>
  );
}
