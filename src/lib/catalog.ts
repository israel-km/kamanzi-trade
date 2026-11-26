import type { Prisma } from "@prisma/client";
import { db } from "./db";

/** Fields needed to draw a product card. */
export const cardSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  compareAtPrice: true,
  stock: true,
  isAvailable: true,
  sizes: true,
  colors: true,
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { key: true } },
} satisfies Prisma.ProductSelect;

export type CardProduct = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export function listProducts(args: {
  where?: Prisma.ProductWhereInput;
  orderBy?: Prisma.ProductOrderByWithRelationInput | Prisma.ProductOrderByWithRelationInput[];
  take?: number;
  skip?: number;
}) {
  return db.product.findMany({
    where: { isArchived: false, ...args.where },
    orderBy: args.orderBy ?? { createdAt: "desc" },
    take: args.take,
    skip: args.skip,
    select: cardSelect,
  });
}

export function inStock(p: { stock: number; isAvailable: boolean }) {
  return p.isAvailable && p.stock > 0;
}
