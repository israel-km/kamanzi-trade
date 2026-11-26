import { z } from "zod";
import { normalizePhone } from "./format";

/** Required Ugandan phone number, normalised to 07XXXXXXXX. */
export const phone = (label = "Phone number") =>
  z.string().transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: `${label} must be a valid Ugandan number, e.g. 0772 123456.` });
      return z.NEVER;
    }
    return normalized;
  });

/** Optional phone number: empty string becomes null. */
export const optionalPhone = (label = "Phone number") =>
  z.string().transform((value, ctx) => {
    if (!value.trim()) return null;
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: `${label} must be a valid Ugandan number, e.g. 0772 123456.` });
      return z.NEVER;
    }
    return normalized;
  });

export const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

export const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((v) => v || null);

/** Whole UGX amount typed into a form (commas and spaces are tolerated). */
export const money = (label: string, opts: { min?: number; max?: number } = {}) =>
  z.string().transform((value, ctx) => {
    const cleaned = value.replace(/[,\s]/g, "");
    const n = Number(cleaned);
    const min = opts.min ?? 0;
    const max = opts.max ?? 500_000_000;
    if (!/^\d+$/.test(cleaned) || !Number.isSafeInteger(n) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: `${label} must be a whole amount in UGX${min > 0 ? ` of at least ${min.toLocaleString("en-US")}` : ""}.` });
      return z.NEVER;
    }
    return n;
  });

export const wholeNumber = (label: string, min: number, max: number) =>
  z.string().transform((value, ctx) => {
    const n = Number(value.trim());
    if (!/^\d+$/.test(value.trim()) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: `${label} must be a number between ${min} and ${max}.` });
      return z.NEVER;
    }
    return n;
  });

/** Reads every form field as a string ("" when missing); files are ignored. */
export function formStrings(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

/** Parses form data with a schema, filling missing string fields with "". */
export function parseForm<T extends z.ZodObject>(
  schema: T,
  formData: FormData,
): { ok: true; data: z.output<T> } | { ok: false; error: string } {
  const raw = formStrings(formData);
  for (const key of Object.keys(schema.shape)) if (!(key in raw)) raw[key] = "";
  const result = schema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, error: result.error.issues[0]?.message ?? "Please check the form and try again." };
}
