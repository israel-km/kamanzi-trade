import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isValidKey, readFile } from "@/lib/storage";

// Serves stored images.
//   products/*  — public (shown in the shop)
//   payments/*  — private: only administrators, or the customer who uploaded it
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const key = (await ctx.params).key.join("/");
  if (!isValidKey(key)) return new Response("Not found", { status: 404 });

  const isPrivate = key.startsWith("payments/");
  if (isPrivate) {
    const user = await getCurrentUser();
    if (!user) return new Response("Not found", { status: 404 });
    if (user.role !== "ADMIN") {
      const own = await db.paymentSubmission.findFirst({
        where: { screenshotKey: key, order: { userId: user.id } },
        select: { id: true },
      });
      if (!own) return new Response("Not found", { status: 404 });
    }
  }

  const file = await readFile(key);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(file.length),
      "Cache-Control": isPrivate ? "private, no-store" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
