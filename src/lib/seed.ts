import { hashPassword } from "./auth";
import {
  AdminUser, Category, Collection, PageContent, Product, Setting,
} from "./models";

/**
 * First-run seed — idempotent. Creates the super admin, the real
 * store catalog (mirrors the client boutique: 16 garments, same
 * names/prices), categories, collections, default settings and CMS
 * pages. No fake orders/customers/reviews are ever seeded.
 *
 * Super admin credentials:
 *  - env ADMIN_EMAIL / ADMIN_PASSWORD if set, otherwise the demo
 *    defaults admin@rupvelle.com / rupvelle2026 (change in production).
 */

const CLIENT = "https://rupvelle.vercel.app";
const img = (g: string, i: number) => `${CLIENT}/images/garments/${g}-${i}.webp`;
const SIZES = ["S", "M", "L", "XL"];
const MEN_SIZES = ["M", "L", "XL", "XXL"];

interface SeedProduct {
  word: string; garment: string; audience: "women" | "men";
  category: string; name: string; nameBn: string; price: number;
  descriptor: string; fabric: string;
  colors: { name: string; hex: string }[];
}

const SEED_PRODUCTS: SeedProduct[] = [
  { word: "DRESS", garment: "dress", audience: "women", category: "Dresses", name: "Flared Satin Midi Dress", nameBn: "ফ্লেয়ার্ড স্যাটিন মিডি ড্রেস", price: 4850, descriptor: "Flowing satin with a softly fitted waist", fabric: "Satin", colors: [{ name: "Dusty Mauve", hex: "#A9717F" }, { name: "Magenta", hex: "#C2185B" }, { name: "Plum", hex: "#7B2D52" }] },
  { word: "SKIRT", garment: "skirt", audience: "women", category: "Skirts", name: "Satin Flared Skirt", nameBn: "স্যাটিন ফ্লেয়ার্ড স্কার্ট", price: 2950, descriptor: "Liquid-sheen pleats that sway as you move", fabric: "Satin", colors: [{ name: "Antique Gold", hex: "#C9A15B" }, { name: "Magenta", hex: "#B3125F" }, { name: "Terracotta", hex: "#C0664A" }] },
  { word: "SHIRT", garment: "shirt", audience: "men", category: "Shirts", name: "Relaxed Button Shirt", nameBn: "রিল্যাক্সড বাটন শার্ট", price: 2450, descriptor: "Easy drape in breathable polished cotton", fabric: "Cotton", colors: [{ name: "Ivory", hex: "#F3EDE2" }, { name: "Sand", hex: "#D8C3A5" }, { name: "Blush", hex: "#E3B7B4" }] },
  { word: "JACKET", garment: "jacket", audience: "men", category: "Jackets", name: "Zip-Front Jacket", nameBn: "জিপ-ফ্রন্ট জ্যাকেট", price: 4850, descriptor: "Clean zip front with a smooth matte finish", fabric: "Matte blend", colors: [{ name: "Taupe", hex: "#8A7663" }, { name: "Plum", hex: "#74304E" }, { name: "Rust", hex: "#B0623F" }] },
  { word: "SLIP", garment: "slip", audience: "women", category: "Dresses", name: "Satin Slip Dress", nameBn: "স্যাটিন স্লিপ ড্রেস", price: 3850, descriptor: "Bias-cut satin that skims the body", fabric: "Satin", colors: [{ name: "Blush", hex: "#E8BFC0" }, { name: "Champagne", hex: "#E5CE8F" }, { name: "Rosewood", hex: "#B76E79" }] },
  { word: "TOP", garment: "top", audience: "women", category: "Tops", name: "Satin V-Neck Top", nameBn: "স্যাটিন ভি-নেক টপ", price: 1950, descriptor: "Fluid V-neck with a soft satin sheen", fabric: "Satin", colors: [{ name: "Terracotta", hex: "#C0664A" }, { name: "Magenta", hex: "#B3125F" }, { name: "Antique Gold", hex: "#C9A15B" }] },
  { word: "KURTI", garment: "w-kurti", audience: "women", category: "Kurtis", name: "Block-Print Kurti", nameBn: "ব্লক-প্রিন্ট কুর্তি", price: 2850, descriptor: "Terracotta block print with a hand-stitched neckline", fabric: "Cotton", colors: [{ name: "Terracotta", hex: "#C0664A" }, { name: "Marigold", hex: "#C99A45" }, { name: "Rosewood", hex: "#A85D68" }] },
  { word: "GOWN", garment: "w-gown", audience: "women", category: "Dresses", name: "Sage Pleated Gown", nameBn: "সেজ প্লিটেড গাউন", price: 5450, descriptor: "Sage pleats that fall in one long line", fabric: "Chiffon", colors: [{ name: "Sage", hex: "#9CAF88" }, { name: "Dusty Rose", hex: "#C99A9C" }, { name: "Slate", hex: "#7C8DA6" }] },
  { word: "BLOUSE", garment: "w-blouse", audience: "women", category: "Tops", name: "Sequin Evening Blouse", nameBn: "সিকুইন ইভনিং ব্লাউজ", price: 2450, descriptor: "Hand-set sequins over deep maroon silk", fabric: "Silk", colors: [{ name: "Maroon", hex: "#6E1423" }, { name: "Rust", hex: "#B0623F" }, { name: "Plum", hex: "#74304E" }] },
  { word: "BLAZER", garment: "w-blazer", audience: "women", category: "Blazers", name: "Sand Linen Blazer", nameBn: "স্যান্ড লিনেন ব্লেজার", price: 4850, descriptor: "Softly tailored sand linen with clean lapels", fabric: "Linen", colors: [{ name: "Sand", hex: "#D8C3A5" }, { name: "Taupe", hex: "#8A7663" }, { name: "Stone", hex: "#A8A29E" }] },
  { word: "SKIRT", garment: "w-skirt", audience: "women", category: "Skirts", name: "Indigo Block-Print Skirt", nameBn: "ইন্ডিগো ব্লক-প্রিন্ট স্কার্ট", price: 2950, descriptor: "Indigo block print on flowing pleated cotton", fabric: "Cotton", colors: [{ name: "Indigo", hex: "#2E4057" }, { name: "Violet", hex: "#5B4A8A" }, { name: "Teal", hex: "#177E7E" }] },
  { word: "PANJABI", garment: "m-panjabi", audience: "men", category: "Panjabi", name: "Ivory Embroidered Panjabi", nameBn: "আইভরি এমব্রয়ডার্ড পাঞ্জাবি", price: 3850, descriptor: "Ivory cotton with delicate gold embroidery", fabric: "Cotton", colors: [{ name: "Ivory", hex: "#F3EDE2" }, { name: "Sand", hex: "#D8C3A5" }, { name: "Blush", hex: "#E3B7B4" }] },
  { word: "KURTA", garment: "m-kurta", audience: "men", category: "Kurtas", name: "Olive Cotton Kurta", nameBn: "অলিভ কটন কুর্তা", price: 2950, descriptor: "Olive cotton with wooden buttons", fabric: "Cotton", colors: [{ name: "Olive", hex: "#7A7A52" }, { name: "Rust", hex: "#B0623F" }, { name: "Slate", hex: "#64748B" }] },
  { word: "SHIRT", garment: "m-shirt", audience: "men", category: "Shirts", name: "Oxford Button-Down Shirt", nameBn: "অক্সফোর্ড বাটন-ডাউন শার্ট", price: 1950, descriptor: "Crisp sky-blue oxford with a button-down collar", fabric: "Oxford cotton", colors: [{ name: "Sky Blue", hex: "#A8C3E0" }, { name: "Periwinkle", hex: "#8A7FC7" }, { name: "Mint", hex: "#7FC7B8" }] },
  { word: "BLAZER", garment: "m-blazer", audience: "men", category: "Blazers", name: "Charcoal Slim Blazer", nameBn: "চারকোল স্লিম ব্লেজার", price: 6450, descriptor: "Charcoal slim tailoring with a matte finish", fabric: "Suiting blend", colors: [{ name: "Charcoal", hex: "#3A3A3C" }, { name: "Navy", hex: "#232B3D" }, { name: "Espresso", hex: "#4A3428" }] },
  { word: "POLO", garment: "m-polo", audience: "men", category: "Polos", name: "Stone Linen Polo", nameBn: "স্টোন লিনেন পোলো", price: 1650, descriptor: "Breezy stone linen with a relaxed collar", fabric: "Linen", colors: [{ name: "Stone", hex: "#CBBFA5" }, { name: "Sand", hex: "#D8C3A5" }, { name: "Olive", hex: "#A3A380" }] },
];

let seeding: Promise<void> | null = null;

export function ensureSeed(): Promise<void> {
  if (!seeding) seeding = runSeed().catch((e) => { seeding = null; throw e; });
  return seeding;
}

async function runSeed(): Promise<void> {
  /* Super admin */
  if ((await AdminUser.countDocuments()) === 0) {
    const email = (process.env.ADMIN_EMAIL || "admin@rupvelle.com").toLowerCase();
    const password = process.env.ADMIN_PASSWORD || "rupvelle2026";
    await AdminUser.create({
      name: "RUPVELLE Admin",
      email,
      passwordHash: await hashPassword(password),
      role: "super_admin",
      active: true,
    });
  }

  /* Categories */
  const catDefs: { name: string; slug: string; audience: "women" | "men" | "kids" | "unisex"; parent?: string; active?: boolean; sort: number }[] = [
    { name: "Women", slug: "women", audience: "women", sort: 1 },
    { name: "Dresses", slug: "women-dresses", audience: "women", parent: "women", sort: 1 },
    { name: "Skirts", slug: "women-skirts", audience: "women", parent: "women", sort: 2 },
    { name: "Kurtis", slug: "women-kurtis", audience: "women", parent: "women", sort: 3 },
    { name: "Tops & Blouses", slug: "women-tops", audience: "women", parent: "women", sort: 4 },
    { name: "Blazers", slug: "women-blazers", audience: "women", parent: "women", sort: 5 },
    { name: "Saree", slug: "women-saree", audience: "women", parent: "women", sort: 6, active: false },
    { name: "Three Piece", slug: "women-three-piece", audience: "women", parent: "women", sort: 7, active: false },
    { name: "Men", slug: "men", audience: "men", sort: 2 },
    { name: "Panjabi", slug: "men-panjabi", audience: "men", parent: "men", sort: 1 },
    { name: "Kurtas", slug: "men-kurtas", audience: "men", parent: "men", sort: 2 },
    { name: "Shirts", slug: "men-shirts", audience: "men", parent: "men", sort: 3 },
    { name: "T-shirts", slug: "men-tshirts", audience: "men", parent: "men", sort: 4, active: false },
    { name: "Polos", slug: "men-polos", audience: "men", parent: "men", sort: 5 },
    { name: "Blazers", slug: "men-blazers", audience: "men", parent: "men", sort: 6 },
    { name: "Jeans", slug: "men-jeans", audience: "men", parent: "men", sort: 7, active: false },
    { name: "Trousers", slug: "men-trousers", audience: "men", parent: "men", sort: 8, active: false },
    { name: "Accessories", slug: "accessories", audience: "unisex", sort: 3, active: false },
    { name: "Kids", slug: "kids", audience: "kids", sort: 4, active: false },
  ];
  const catIdBySlug = new Map<string, string>();
  for (const def of catDefs) {
    const clean = def as { name: string; slug: string; audience: "women" | "men" | "kids" | "unisex"; parent?: string; active?: boolean; sort: number };
    let doc = await Category.findOne({ slug: clean.slug });
    if (!doc) {
      doc = await Category.create({
        name: clean.name,
        slug: clean.slug,
        audience: clean.audience,
        parentId: clean.parent ? (catIdBySlug.get(clean.parent) ?? null) : null,
        sortOrder: clean.sort,
        active: clean.active ?? true,
      });
    }
    catIdBySlug.set(clean.slug, String(doc._id));
  }

  const subcatFor = (audience: "women" | "men", category: string): { parentSlug: string; subName: string } => {
    const map: Record<string, string> = {
      Dresses: audience === "women" ? "women-dresses" : "",
      Skirts: "women-skirts",
      Kurtis: "women-kurtis",
      Tops: "women-tops",
      Blazers: audience === "women" ? "women-blazers" : "men-blazers",
      Shirts: "men-shirts",
      Jackets: "men-shirts",
      Panjabi: "men-panjabi",
      Kurtas: "men-kurtas",
      Polos: "men-polos",
    };
    return { parentSlug: map[category] || audience, subName: category };
  };

  /* Products */
  const productIds: Record<string, string[]> = { signature: [], women: [], men: [] };
  let idx = 0;
  for (const sp of SEED_PRODUCTS) {
    idx += 1;
    const sku = "RV-" + String(idx).padStart(4, "0");
    const sizes = sp.audience === "men" ? MEN_SIZES : SIZES;
    const { parentSlug, subName } = subcatFor(sp.audience, sp.category);
    let doc = await Product.findOne({ sku });
    if (!doc) {
      doc = await Product.create({
        name: sp.name,
        nameBn: sp.nameBn,
        slug: sp.word.toLowerCase() + "-" + sp.garment,
        sku,
        barcode: "",
        description: sp.descriptor + ". RUPVELLE demo catalog piece (edit anytime in admin).",
        regularPrice: sp.price,
        salePrice: sp.price,
        costPrice: Math.round(sp.price * 0.55),
        images: [0, 1, 2].map((i) => img(sp.garment, i)),
        video: "",
        categoryId: catIdBySlug.get(sp.audience) ?? "",
        subcategory: subName,
        collectionId: "",
        brand: "RUPVELLE",
        tags: [sp.audience, sp.category.toLowerCase()],
        featured: idx <= 3,
        newArrival: false,
        bestSeller: false,
        trending: false,
        relatedIds: [],
        status: "published",
        publishedAt: new Date(),
        lowStockThreshold: 5,
        ratingAvg: 0,
        ratingCount: 0,
        variants: sizes.map((s) => ({
          size: s,
          color: sp.colors[0]!.name,
          colorHex: sp.colors[0]!.hex,
          fabric: sp.fabric,
          material: sp.fabric,
          sku: sku + "-" + s,
          priceDelta: 0,
          stock: 20,
        })),
        seo: { title: sp.name + " | RUPVELLE", description: sp.descriptor, keywords: "", slug: "" },
      });
    }
    const id = String(doc._id);
    if (idx <= 6) productIds.signature.push(id);
    if (sp.audience === "women" && idx > 6) productIds.women.push(id);
    if (sp.audience === "men") productIds.men.push(id);
    void parentSlug;
  }

  /* Collections (match storefront rails) */
  const colDefs = [
    { name: "Signature Rail", slug: "signature", description: "The six garments from the boutique rail" },
    { name: "Women", slug: "women", description: "Kurti, gown, blouse, blazer and skirt" },
    { name: "Men", slug: "men", description: "Panjabi, kurta, shirt, blazer and polo" },
  ];
  for (const cd of colDefs) {
    const existing = await Collection.findOne({ slug: cd.slug });
    const ids = productIds[cd.slug] || [];
    if (!existing) {
      await Collection.create({
        name: cd.name,
        slug: cd.slug,
        description: (cd as { description: string }).description,
        coverImage: ids[0] ? "" : "",
        type: "collection",
        season: "",
        active: true,
        productIds: ids,
      });
    }
  }
  // Link products to collections
  const allCols = await Collection.find().lean();
  for (const c of allCols) {
    await Product.updateMany(
      { _id: { $in: c.productIds } },
      { $set: { collectionId: String(c._id) } },
    );
  }

  /* Settings defaults */
  const defaults: Record<string, unknown> = {
    general: {
      siteName: "RUPVELLE",
      tagline: "Wear Your Grace",
      currency: "BDT",
      timezone: "Asia/Dhaka",
      language: "bn-en",
      announcement: "",
      maintenanceMode: false,
      email: "hello@rupvelle.com",
      phone: "",
      address: "Dhaka, Bangladesh",
    },
    branding: { logo: "", favicon: "", primaryColor: "#4A1428", accentColor: "#C6A15B", backgroundColor: "#0B2E21" },
    social: { facebook: "", instagram: "", youtube: "", whatsapp: "" },
    payments: { cod: true, bkash: false, nagad: false, sslcommerz: false, bkashNumber: "", nagadNumber: "" },
    shipping: {
      insideDhaka: 60,
      outsideDhaka: 120,
      freeAbove: 3000,
      couriers: ["Pathao", "Steadfast", "RedX"],
      defaultCourier: "Pathao",
    },
    homepage: {
      showEditorial: true,
      showPromo: true,
      showStory: true,
      showNewsletter: true,
      sectionOrder: ["collection", "editorial", "promo", "story", "newsletter"],
    },
    seo: { metaTitle: "RUPVELLE — Wear Your Grace", metaDescription: "", keywords: "", ogImage: "", googleAnalyticsId: "", searchConsole: "" },
    email: { provider: "", fromEmail: "", smtpHost: "", configured: false },
    sms: { provider: "", senderId: "", configured: false },
  };
  for (const [key, value] of Object.entries(defaults)) {
    const exists = await Setting.findOne({ key });
    if (!exists) await Setting.create({ key, value });
  }

  /* CMS pages */
  const pages: { slug: string; title: string; body: string }[] = [
    { slug: "about", title: "About RUPVELLE", body: "RUPVELLE is a Dhaka boutique crafting graceful garments — dresses, kurtis, panjabi and tailored pieces. Wear your grace." },
    { slug: "contact", title: "Contact Us", body: "Email: hello@rupvelle.com\nDhaka, Bangladesh\nSupport hours: Sat–Thu, 10am–8pm (Asia/Dhaka)." },
    { slug: "faq", title: "FAQ", body: "Q: Is Cash on Delivery available?\nA: Yes, pay at your doorstep anywhere in Bangladesh.\n\nQ: How long is delivery?\nA: Inside Dhaka 24–48 hours; outside Dhaka 2–4 days.\n\nQ: Can I exchange?\nA: Unworn items can be exchanged within 7 days with tags intact." },
    { slug: "privacy-policy", title: "Privacy Policy", body: "We collect only the information needed to deliver your order (name, phone, address). We never sell personal data. Contact hello@rupvelle.com for data questions." },
    { slug: "terms", title: "Terms and Conditions", body: "By ordering from RUPVELLE you agree to accurate delivery information, Cash-on-Delivery payment on receipt, and our return policy." },
    { slug: "return-refund", title: "Return and Refund Policy", body: "Unworn items with tags can be returned or exchanged within 7 days of delivery. Report issues via Support with your order number." },
    { slug: "shipping-policy", title: "Shipping Policy", body: "Inside Dhaka delivery charge ৳60 (24–48h). Outside Dhaka ৳120 (2–4 days). Free delivery on orders above ৳3,000." },
  ];
  for (const p of pages) {
    const exists = await PageContent.findOne({ slug: p.slug });
    if (!exists) await PageContent.create({ ...p, status: "published" });
  }
}
