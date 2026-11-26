import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { getCurrentUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const raw = (await searchParams).next;
  const user = await getCurrentUser();
  if (user) redirect(safeNext(raw, "/"));
  const next = raw ? safeNext(raw, "") : "";

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-5 sm:p-7">
        <h1 className="text-xl font-bold">Log in to your account</h1>
        {next === "/checkout" ? (
          <p className="notice-info mt-3">Please log in or create an account to complete your order. Your cart is saved.</p>
        ) : (
          <p className="mt-1 text-sm text-neutral-600">Welcome back to Kamanzi Trade.</p>
        )}
        <ActionForm action={loginAction} className="mt-5 space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label className="label" htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" autoComplete="email" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
          </div>
          <SubmitButton className="btn btn-primary w-full">Log in</SubmitButton>
        </ActionForm>
        <p className="mt-5 text-center text-sm text-neutral-600">
          New to Kamanzi Trade?{" "}
          <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand-600 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
