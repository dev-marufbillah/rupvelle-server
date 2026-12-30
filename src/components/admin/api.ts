/** Client API helper for the RUPVELLE admin server. All calls go to /api/admin/* (same origin, httpOnly cookie session). */

export interface SessionAdmin {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Variant {
  size: string; color: string; colorHex: string; fabric: string;
  material: string; sku: string; priceDelta: number; stock: number;
}

export interface Product {
  _id: string; name: string; nameBn: string; slug: string; sku: string; barcode: string;
  description: string; regularPrice: number; salePrice: number; costPrice: number;
  images: string[]; video: string; categoryId: string; subcategory: string;
  collectionId: string; brand: string; tags: string[];
  featured: boolean; newArrival: boolean; bestSeller: boolean; trending: boolean;
  relatedIds: string[]; status: "draft" | "published" | "scheduled";
  publishedAt?: string; lowStockThreshold: number; ratingAvg: number; ratingCount: number;
  variants: Variant[]; seo: { title: string; description: string; keywords: string; slug: string };
  createdAt: string;
}

export interface Category {
  _id: string; name: string; nameBn: string; slug: string; parentId: string | null;
  description: string; image: string; banner: string; sortOrder: number;
  active: boolean; audience: string;
  seo: { title: string; description: string; keywords: string };
}

export interface Collection {
  _id: string; name: string; slug: string; description: string; coverImage: string;
  type: string; season: string; scheduledFrom?: string; scheduledTo?: string;
  active: boolean; productIds: string[]; createdAt: string;
}

export interface OrderItem {
  productId: string; name: string; size: string; color: string;
  qty: number; price: number; costPrice: number; categoryName: string; variantIndex: number;
}

export interface Order {
  _id: string; orderNo: string;
  customer: { name: string; email: string; phone: string };
  shippingAddress: { name: string; phone: string; address: string; city: string; zone: string };
  items: OrderItem[]; subtotal: number; discount: number; shippingCharge: number; total: number;
  paymentMethod: string; paymentStatus: string; status: string;
  statusHistory: { status: string; at: string; note: string; by: string }[];
  trackingNumber: string; courier: string; notes: string; couponCode: string;
  source: string; createdAt: string; updatedAt: string;
}

export interface CustomerRow {
  _id: string; name: string; email: string; phone: string;
  addresses: { label: string; name: string; phone: string; address: string; city: string }[];
  notes: string; blocked: boolean; orderCount: number; totalSpent: number; vip: boolean;
  createdAt: string;
}

export interface Coupon {
  _id: string; code: string; type: string; value: number; minOrder: number;
  expiry?: string; usageLimit: number; usedCount: number; active: boolean;
  description: string; createdAt: string;
}

export interface Review {
  _id: string; productId: string; productName: string; customerName: string;
  rating: number; title: string; body: string; status: string; reply: string;
  verifiedPurchase: boolean; createdAt: string;
}

export interface ReturnReq {
  _id: string; orderId: string; orderNo: string; customerName: string; customerPhone: string;
  itemSummary: string; type: string; reason: string; condition: string;
  status: string; refundStatus: string; exchangeOrderId: string; adminNote: string;
  createdAt: string;
}

export interface Ticket {
  _id: string; subject: string;
  customer: { name: string; email: string; phone: string };
  message: string; status: string; priority: string;
  replies: { from: string; body: string; at: string }[];
  createdAt: string;
}

export interface AdminNotification {
  _id: string; type: string; title: string; body: string; link: string;
  read: boolean; createdAt: string;
}

export interface MediaItem {
  _id: string; url: string; type: string; title: string; category: string;
  sizeBytes: number; createdAt: string;
}

export interface StaffMember {
  _id: string; name: string; email: string; role: string; active: boolean;
  lastLoginAt?: string; createdAt: string;
}

export interface Paged<T> {
  items: T[]; total: number; page: number; limit: number; pages: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = path.startsWith("/api/") ? path : "/api/admin" + path;
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; error?: string };
  if (!res.ok || json.ok === false) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body ?? {}) }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body ?? {}) }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

export const bdt = (n: number | undefined | null) =>
  "৳" + Math.round(Number(n || 0)).toLocaleString("en-IN");

export const fmtDate = (d?: string) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const fmtDay = (d?: string) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export function downloadCsv(path: string, filename: string) {
  const a = document.createElement("a");
  a.href = path;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
