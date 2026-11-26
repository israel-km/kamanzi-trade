import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "@/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { getCurrentUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const raw = (await searchParams).next;
  const user = await getCurrentUser();
  if (user) redirect(safeNext(raw, "/"));
  const next = raw ? safeNext(raw, "") : "";

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-5 sm:p-7">
        <h1 className="text-xl font-bold">Create your account</h1>
        <p className="mt-1 text-sm text-neutral-600">Order faster, save your addresses and track your deliveries.</p>
        <ActionForm action={registerAction} className="mt-5 space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <input id="name" name="name" autoComplete="name" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone number</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07XX XXX XXX" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" autoComplete="email" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
            <p className="hint">At least 8 characters.</p>
          </div>
          <SubmitButton className="btn btn-primary w-full">Create account</SubmitButton>
        </ActionForm>
        <p className="mt-5 text-center text-sm text-neutral-600">
          Already have an account?{" "}
          <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand-600 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
