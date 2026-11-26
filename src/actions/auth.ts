"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  clientIp,
  createSession,
  destroyAllSessions,
  destroySession,
  getCurrentUser,
  rateLimit,
  safeNext,
} from "@/lib/auth";
import { mergeGuestCart } from "@/lib/cart";
import { db } from "@/lib/db";
import type { ActionState } from "@/lib/format";
import { hashPassword, verifyPassword } from "@/lib/password";
import { optionalPhone, optionalText, parseForm, phone, text } from "@/lib/validation";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(120));
const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(200, "Password is too long.");

const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = parseForm(
    z.object({ name: text("Full name", 2, 80), phone: phone(), email, password, next: z.string() }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const data = parsed.data;

  if (!rateLimit(`register:${await clientIp()}`, 10, 60 * 60 * 1000)) return { error: TOO_MANY };

  let userId: string;
  try {
    const user = await db.user.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email,
        passwordHash: await hashPassword(data.password),
      },
    });
    userId = user.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "An account with this email already exists. Please log in instead." };
    }
    throw e;
  }

  await createSession(userId);
  await mergeGuestCart(userId);
  redirect(safeNext(data.next, "/"));
}

let dummyHash: Promise<string> | null = null;

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = parseForm(
    z.object({ email: z.string().trim().toLowerCase().max(120), password: z.string().max(200), next: z.string() }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const data = parsed.data;

  const ip = await clientIp();
  if (!rateLimit(`login:${ip}:${data.email}`, 8, 15 * 60 * 1000) || !rateLimit(`login:${ip}`, 40, 15 * 60 * 1000)) {
    return { error: TOO_MANY };
  }

  const user = await db.user.findUnique({ where: { email: data.email } });
  // Always run a hash comparison so response time does not reveal whether the email exists.
  dummyHash ??= hashPassword("not-a-real-password");
  const valid = await verifyPassword(data.password, user?.passwordHash ?? (await dummyHash));
  if (!user || !valid) return { error: "Incorrect email or password." };

  await createSession(user.id);
  await mergeGuestCart(user.id);
  redirect(safeNext(data.next, user.role === "ADMIN" ? "/admin" : "/"));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in again." };
  const parsed = parseForm(z.object({ name: text("Full name", 2, 80), phone: phone(), email }), formData);
  if (!parsed.ok) return { error: parsed.error };
  try {
    await db.user.update({ where: { id: user.id }, data: parsed.data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "That email address is already used by another account." };
    }
    throw e;
  }
  revalidatePath("/", "layout");
  return { message: "Your details have been updated." };
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in again." };
  const parsed = parseForm(z.object({ currentPassword: z.string().max(200), newPassword: password }), formData);
  if (!parsed.ok) return { error: parsed.error };

  if (!rateLimit(`pw:${user.id}`, 8, 15 * 60 * 1000)) return { error: TOO_MANY };
  const record = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!record || !(await verifyPassword(parsed.data.currentPassword, record.passwordHash))) {
    return { error: "Your current password is not correct." };
  }
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });
  // Sign out every other device, then keep this one logged in.
  await destroyAllSessions(user.id);
  await createSession(user.id);
  return { message: "Your password has been changed." };
}

export async function saveAddressAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in again." };
  const parsed = parseForm(
    z.object({
      id: z.string(),
      label: text("Label", 1, 30),
      fullName: text("Full name", 2, 80),
      phone: phone(),
      altPhone: optionalPhone("Alternative number"),
      zoneId: z.string(),
      town: text("Town / city", 2, 80),
      details: text("Delivery location", 3, 300),
      instructions: optionalText("Delivery instructions", 300),
      isDefault: z.string(),
    }),
    formData,
  );
  if (!parsed.ok) return { error: parsed.error };
  const { id, isDefault, zoneId, ...fields } = parsed.data;

  const zone = zoneId ? await db.deliveryZone.findUnique({ where: { id: zoneId } }) : null;
  const makeDefault = isDefault === "on";
  const data = { ...fields, zoneId: zone?.id ?? null, isDefault: makeDefault };

  await db.$transaction(async (tx) => {
    if (makeDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    if (id) {
      // updateMany with userId in the filter: a customer can only ever edit their own address.
      await tx.address.updateMany({ where: { id, userId: user.id }, data });
    } else {
      const count = await tx.address.count({ where: { userId: user.id } });
      if (count >= 10) throw new Error("Address limit reached");
      await tx.address.create({ data: { ...data, userId: user.id, isDefault: makeDefault || count === 0 } });
    }
  });
  revalidatePath("/account");
  return { message: id ? "Address updated." : "Address saved." };
}

export async function deleteAddressAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const id = String(formData.get("id") ?? "");
  await db.address.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/account");
}
