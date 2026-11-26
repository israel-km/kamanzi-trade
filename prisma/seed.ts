// Seeds the database with categories, delivery areas, sample products and the
// first administrator account. Safe to run more than once: existing data is kept.
import { PrismaClient } from "@prisma/client";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "../src/lib/password";
import { saveImageBuffer } from "../src/lib/storage";

try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on real environment variables.
}

const db = new PrismaClient();

const categories = [
  "Men's Clothing",
  "Women's Clothing",
  "Children's Clothing",
  "Shoes",
  "Electronics",
  "Bags",
  "Beauty Products",
  "Accessories",
  "Household Items",
];

const zones: [name: string, fee: number, estimate: string][] = [
  ["Kampala – Central", 5000, "Same day"],
  ["Kampala – Suburbs", 7000, "Same day"],
  ["Wakiso", 8000, "Same day"],
  ["Mukono", 10000, "1 day"],
  ["Entebbe", 10000, "1 day"],
  ["Jinja", 15000, "1–2 days"],
  ["Masaka", 18000, "1–2 days"],
  ["Mbale", 20000, "1–2 days"],
  ["Mbarara", 20000, "1–2 days"],
  ["Fort Portal", 22000, "2–3 days"],
  ["Gulu", 25000, "2–3 days"],
  ["Arua", 30000, "2–3 days"],
];

const CLOTHES = ["S", "M", "L", "XL", "XXL"];

type SeedProduct = {
  name: string;
  category: string;
  price: number;
  was?: number;
  stock: number;
  images: string[];
  sizes?: string[];
  colors?: string[];
  featured?: boolean;
  sold?: number;
  description: string;
};

const products: SeedProduct[] = [
  // ---- Men's Clothing
  { name: "Classic Cotton Crew-Neck T-Shirt", category: "Men's Clothing", price: 25000, was: 35000, stock: 120, images: ["white-tee-1", "white-tee-2"], sizes: CLOTHES, colors: ["White", "Black", "Navy", "Maroon"], featured: true, sold: 84, description: "A soft, breathable 100% cotton T-shirt that works with everything. Regular fit, reinforced collar that keeps its shape wash after wash.\n\n• 100% combed cotton, 180 gsm\n• Regular fit\n• Machine washable" },
  { name: "Men's Slim-Fit Checked Three-Piece Suit", category: "Men's Clothing", price: 380000, was: 450000, stock: 14, images: ["checked-suit"], sizes: ["46", "48", "50", "52", "54"], colors: ["Blue"], featured: true, sold: 9, description: "Sharp three-piece suit in a subtle blue check — jacket, waistcoat and trousers. Ideal for weddings, introductions and the office.\n\n• Slim fit, fully lined jacket\n• Two-button closure\n• Dry clean only" },
  { name: "Essential Black Graphic Tee", category: "Men's Clothing", price: 30000, stock: 60, images: ["black-tee"], sizes: CLOTHES, colors: ["Black"], sold: 31, description: "Heavyweight black tee with a minimal chest print. Pre-shrunk cotton with a relaxed streetwear fit." },
  { name: "Faux Leather Biker Jacket", category: "Men's Clothing", price: 185000, was: 220000, stock: 18, images: ["leather-jacket"], sizes: ["M", "L", "XL"], colors: ["Black"], sold: 12, description: "Classic biker jacket in durable faux leather with an asymmetric zip, zipped cuffs and a quilted lining for cool evenings." },
  { name: "Lightweight Bomber Jacket", category: "Men's Clothing", price: 95000, stock: 25, images: ["bomber-jacket"], sizes: ["S", "M", "L", "XL"], colors: ["Rust"], sold: 7, description: "A light satin-finish bomber with ribbed collar, cuffs and hem. Easy to layer over a tee or shirt." },
  { name: "Printed Chambray Casual Shirt", category: "Men's Clothing", price: 55000, stock: 40, images: ["print-shirt"], sizes: CLOTHES, colors: ["Blue"], sold: 15, description: "Soft chambray shirt with a fine all-over print and three-quarter sleeves. Smart enough for work, relaxed enough for the weekend." },

  // ---- Women's Clothing
  { name: "Red Floral Wrap Dress", category: "Women's Clothing", price: 85000, was: 110000, stock: 30, images: ["red-dress"], sizes: ["S", "M", "L", "XL"], colors: ["Red"], featured: true, sold: 46, description: "A flattering wrap dress in a bright floral print with flutter sleeves and a full, flowing skirt. Comes with a matching belt." },
  { name: "Hand-Crochet Knit Poncho", category: "Women's Clothing", price: 60000, stock: 22, images: ["knit-poncho"], sizes: ["One Size"], colors: ["Cream"], sold: 11, description: "Lightweight open-knit poncho with a fringed hem. Throw it over a dress or jeans for an effortless layered look." },
  { name: "Floral Summer Maxi Dress", category: "Women's Clothing", price: 75000, stock: 26, images: ["floral-dress"], sizes: ["S", "M", "L"], colors: ["White Floral"], sold: 19, description: "Airy maxi dress in a soft floral print with a wrap front and flowing sleeves — made for warm days." },
  { name: "Off-Shoulder Evening Top", category: "Women's Clothing", price: 48000, was: 60000, stock: 35, images: ["evening-top"], sizes: ["S", "M", "L", "XL"], colors: ["Plum"], sold: 23, description: "Elegant off-shoulder top in a stretch fabric that holds its shape. Dress it up for dinner or a night out." },
  { name: "Unisex Fleece Sweatshirt", category: "Women's Clothing", price: 50000, stock: 0, images: ["sweatshirt"], sizes: CLOTHES, colors: ["White"], sold: 38, description: "Cosy brushed-fleece sweatshirt with ribbed cuffs and hem. A relaxed unisex fit for chilly mornings." },

  // ---- Children's Clothing
  { name: "Boys' Cardigan & Shorts Smart Set", category: "Children's Clothing", price: 65000, stock: 20, images: ["boys-set"], sizes: ["2-3Y", "4-5Y", "6-7Y", "8-9Y"], colors: ["Navy"], featured: true, sold: 14, description: "Three-piece smart set for boys: navy cardigan, crisp shirt with bow tie and matching shorts. Perfect for church, parties and photos." },
  { name: "Baby Tee & Beanie Gift Set", category: "Children's Clothing", price: 40000, was: 48000, stock: 28, images: ["baby-set"], sizes: ["0-6M", "6-12M", "12-18M"], sold: 21, description: "Soft cotton T-shirt and knitted bobble beanie for little ones. A lovely gift for new parents." },
  { name: "Girls' Polka Dot Blouse", category: "Children's Clothing", price: 32000, stock: 33, images: ["girls-blouse"], sizes: ["2-3Y", "4-5Y", "6-7Y"], colors: ["White"], sold: 8, description: "Sweet long-sleeved blouse with playful polka dots. Light cotton that is gentle on young skin." },

  // ---- Shoes
  { name: "Men's Suede Brogue Shoes", category: "Shoes", price: 160000, was: 195000, stock: 16, images: ["suede-brogues"], sizes: ["40", "41", "42", "43", "44", "45"], colors: ["Green"], featured: true, sold: 17, description: "Handsome suede brogues with classic punched detailing and a cushioned insole. Stand out at the office or a function." },
  { name: "Floral Print High Heels", category: "Shoes", price: 90000, stock: 19, images: ["floral-heels"], sizes: ["36", "37", "38", "39", "40", "41"], colors: ["Blue Floral"], sold: 13, description: "Pointed-toe stiletto heels in a bold floral print. 10 cm heel with a padded footbed." },
  { name: "Chunky Colour-Block Sneakers", category: "Shoes", price: 130000, was: 150000, stock: 24, images: ["chunky-sneakers"], sizes: ["37", "38", "39", "40", "41", "42", "43"], colors: ["Multicolour"], sold: 29, description: "On-trend chunky sneakers with a colour-block upper and a thick cushioned sole for all-day comfort." },
  { name: "Lightweight Running Shoes", category: "Shoes", price: 110000, stock: 32, images: ["running-shoes"], sizes: ["39", "40", "41", "42", "43", "44", "45"], colors: ["Black"], sold: 52, description: "Breathable mesh running shoes with a flexible, shock-absorbing sole. Ideal for jogging, the gym and everyday wear." },

  // ---- Electronics
  { name: "Wireless Over-Ear Headphones", category: "Electronics", price: 120000, was: 150000, stock: 40, images: ["headphones-1", "headphones-2"], colors: ["Black"], featured: true, sold: 67, description: "Bluetooth over-ear headphones with deep bass, soft ear cushions and up to 30 hours of playback.\n\n• Bluetooth 5.3\n• Built-in microphone for calls\n• Folds flat for travel\n• USB-C charging cable included" },
  { name: "Smart Fitness Watch", category: "Electronics", price: 95000, stock: 35, images: ["smart-watch"], colors: ["White", "Black"], sold: 41, description: "Track steps, heart rate and sleep, and see calls and messages on your wrist. Water resistant with up to 7 days of battery life." },
  { name: "True Wireless Earbuds with Charging Case", category: "Electronics", price: 70000, was: 85000, stock: 55, images: ["earbuds"], colors: ["Black", "White"], featured: true, sold: 73, description: "Compact wireless earbuds with clear sound, touch controls and a pocket-size charging case that gives up to 24 hours of listening." },
  { name: "6.1-inch Smartphone, 128GB Dual SIM", category: "Electronics", price: 650000, was: 720000, stock: 12, images: ["smartphone"], colors: ["Black"], sold: 6, description: "A fast, reliable 4G smartphone with a bright 6.1-inch display, 128GB storage, dual SIM and an all-day battery.\n\n• 6GB RAM, 128GB storage\n• 48MP main camera\n• 5000mAh battery\n• Charger and case included" },

  // ---- Bags
  { name: "Water-Resistant Laptop Backpack", category: "Bags", price: 85000, stock: 38, images: ["navy-backpack"], colors: ["Navy"], featured: true, sold: 44, description: "Slim everyday backpack with a padded 15.6-inch laptop sleeve, water-resistant fabric and hidden back pocket for valuables." },
  { name: "Structured Leather Handbag", category: "Bags", price: 140000, was: 175000, stock: 15, images: ["red-handbag"], colors: ["Red"], sold: 18, description: "A statement top-handle handbag in smooth leather with a polished clasp and a detachable shoulder strap." },
  { name: "Chain-Strap Crossbody Bag", category: "Bags", price: 65000, stock: 27, images: ["pink-crossbody"], colors: ["Pink"], sold: 22, description: "Compact crossbody bag with a chevron front and a silver chain strap. Fits your phone, cards and essentials." },
  { name: "Canvas Travel Rucksack", category: "Bags", price: 115000, stock: 20, images: ["canvas-backpack"], colors: ["Olive"], sold: 10, description: "Rugged waxed-canvas rucksack with leather trims, multiple pockets and padded straps. Built for weekend trips and safaris." },
  { name: "Woven Top-Handle Handbag", category: "Bags", price: 98000, stock: 9, images: ["woven-handbag"], colors: ["Orange"], sold: 5, description: "A cheerful woven basket-style handbag with a leather flap and top handle. Roomy enough for daily essentials." },

  // ---- Beauty Products
  { name: "Makeup Essentials Brush & Cosmetics Set", category: "Beauty Products", price: 78000, was: 95000, stock: 30, images: ["makeup-set"], featured: true, sold: 36, description: "Everything for a complete look: powder and blush brushes, pressed powder, blush, mascara, lip colour and more in one set." },
  { name: "Botanical Body Oil & Care Set", category: "Beauty Products", price: 68000, stock: 24, images: ["body-oil-set"], sold: 16, description: "A nourishing body-care set with botanical body oil, balm and scrub made with natural plant extracts." },
  { name: "Shampoo & Conditioner Hair Care Trio", category: "Beauty Products", price: 54000, stock: 42, images: ["haircare-trio"], sold: 27, description: "Gentle repair shampoo, conditioner and leave-in treatment for soft, healthy hair. Suitable for natural and treated hair. 3 × 250ml." },
  { name: "Hemp Seed Oil Skincare Duo", category: "Beauty Products", price: 45000, was: 52000, stock: 33, images: ["skincare-oil"], sold: 20, description: "Cold-pressed hemp seed oil and activated charcoal face mask to cleanse, moisturise and balance your skin." },

  // ---- Accessories
  { name: "Classic Black Sunglasses UV400", category: "Accessories", price: 35000, was: 45000, stock: 50, images: ["sunglasses"], colors: ["Black"], featured: true, sold: 58, description: "Timeless square-frame sunglasses with UV400 lenses that protect your eyes from the sun. Includes a soft pouch." },
  { name: "Rose Gold Chronograph Watch", category: "Accessories", price: 210000, was: 260000, stock: 10, images: ["chrono-watch"], sold: 11, description: "An elegant chronograph watch with a rose gold case, leather strap and date window. Water resistant to 30 m. Gift box included." },
  { name: "Freshwater Pearl Necklace", category: "Accessories", price: 150000, stock: 8, images: ["pearl-necklace"], sold: 4, description: "A single strand of lustrous freshwater pearls with a decorative clasp, presented in a gift box. A classic for brides and special occasions." },
  { name: "Crystal Drop Earrings", category: "Accessories", price: 42000, stock: 26, images: ["drop-earrings"], colors: ["Blue"], sold: 15, description: "Sparkling drop earrings with deep blue stones framed by clear crystals. Lightweight and comfortable for long events." },
  { name: "Genuine Leather Bifold Wallet", category: "Accessories", price: 38000, stock: 45, images: ["leather-wallet"], colors: ["Brown"], sold: 33, description: "Slim bifold wallet in genuine leather with 6 card slots, 2 note compartments and an ID window." },
  { name: "Adjustable Trucker Cap", category: "Accessories", price: 20000, stock: 70, images: ["trucker-cap"], colors: ["White", "Black"], sold: 25, description: "Lightweight trucker cap with a breathable mesh back and adjustable snap closure. One size fits most." },

  // ---- Household Items
  { name: "Insulated Stainless Steel Water Bottle 750ml", category: "Household Items", price: 38000, was: 45000, stock: 65, images: ["water-bottle"], colors: ["Green", "Black"], featured: true, sold: 49, description: "Double-wall insulated bottle that keeps drinks cold for 24 hours or hot for 12. Leak-proof lid, BPA-free." },
  { name: "Adjustable Metal Floor Lamp", category: "Household Items", price: 135000, stock: 12, images: ["floor-lamp"], colors: ["Grey"], sold: 6, description: "Modern floor lamp with an adjustable metal shade — ideal beside a sofa or reading chair. Takes a standard E27 bulb (not included)." },
  { name: "Pendant Ceiling Light", category: "Household Items", price: 72000, stock: 18, images: ["pendant-light"], colors: ["Grey"], sold: 9, description: "Simple dome pendant light for dining areas, kitchens and bedrooms. 1.2 m adjustable cord, E27 bulb holder." },
  { name: "3-Seater Velvet Sofa", category: "Household Items", price: 1450000, was: 1650000, stock: 4, images: ["velvet-sofa"], colors: ["Emerald Green"], sold: 2, description: "A deep, comfortable three-seater sofa in soft velvet with solid wooden legs. Delivery within Kampala and Wakiso is arranged after order confirmation." },
  { name: "Accent Armchair", category: "Household Items", price: 520000, stock: 6, images: ["armchair"], colors: ["Mustard"], sold: 3, description: "Compact mid-century style armchair with a padded seat and tapered wooden legs. Brightens any living room or office corner." },
  { name: "20L Microwave Oven", category: "Household Items", price: 330000, was: 370000, stock: 11, images: ["microwave"], colors: ["White"], sold: 8, description: "Easy-to-use 20-litre microwave with 5 power levels, defrost setting and a 30-minute timer. 700W." },
  { name: "Countertop Toaster Oven", category: "Household Items", price: 280000, stock: 7, images: ["toaster-oven"], colors: ["Black"], sold: 5, description: "Bake, toast and grill in one compact oven. Includes a baking tray and wire rack, with temperature control up to 230°C." },
];

function slugify(input: string) {
  return input.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

async function main() {
  // --- administrator
  const email = (process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "";
  if (!email || password.length < 10 || password === "change-me-before-seeding") {
    throw new Error("Set SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD of at least 10 characters in .env before seeding.");
  }
  const existingAdmin = await db.user.findUnique({ where: { email } });
  if (!existingAdmin) {
    await db.user.create({
      data: {
        email,
        name: process.env.SEED_ADMIN_NAME || "Shop Administrator",
        phone: process.env.SEED_ADMIN_PHONE || "0700000000",
        passwordHash: await hashPassword(password),
        role: "ADMIN",
      },
    });
    console.log(`Administrator created: ${email}`);
  } else {
    console.log(`Administrator already exists: ${email}`);
  }

  await db.shopSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });

  // --- categories and delivery areas
  for (const [i, name] of categories.entries()) {
    await db.category.upsert({ where: { slug: slugify(name) }, create: { name, slug: slugify(name), sortOrder: i }, update: {} });
  }
  for (const [i, [name, fee, estimate]] of zones.entries()) {
    await db.deliveryZone.upsert({ where: { name }, create: { name, fee, estimate, sortOrder: i }, update: {} });
  }

  // --- sample products
  if ((await db.product.count()) > 0) {
    console.log("Products already exist — sample products were not added again.");
    return;
  }
  const categoryIds = new Map((await db.category.findMany()).map((c) => [c.name, c.id]));
  const imageDir = path.join(__dirname, "seed-images");
  const now = Date.now();
  for (const [i, p] of products.entries()) {
    const keys: string[] = [];
    for (const image of p.images) {
      keys.push(await saveImageBuffer(await fs.readFile(path.join(imageDir, `${image}.jpg`)), "products"));
    }
    await db.product.create({
      data: {
        name: p.name,
        slug: slugify(p.name),
        description: p.description,
        price: p.price,
        compareAtPrice: p.was ?? null,
        categoryId: categoryIds.get(p.category)!,
        sizes: p.sizes ?? [],
        colors: p.colors ?? [],
        stock: p.stock,
        isFeatured: p.featured ?? false,
        soldCount: p.sold ?? 0,
        // Spread creation times so "New arrivals" has a sensible order.
        createdAt: new Date(now - ((i * 7) % products.length) * 36 * 60 * 60 * 1000),
        images: { create: keys.map((key, n) => ({ key, sortOrder: n })) },
      },
    });
  }
  console.log(`Added ${products.length} sample products.`);
}

main()
  .catch((e) => {
    console.error(e.message || e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
