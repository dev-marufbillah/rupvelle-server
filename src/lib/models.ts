import { models, model, Schema, type Document } from "mongoose";

/**
 * RUPVELLE MongoDB schemas — one source of truth for the server API.
 * The storefront client never touches these directly; everything
 * goes through validated API routes that recompute prices/totals.
 */

export const ROLES = [
  "super_admin",
  "admin",
  "manager",
  "product_manager",
  "order_manager",
  "inventory_manager",
  "support",
  "marketing",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  manager: "Manager",
  product_manager: "Product Manager",
  order_manager: "Order Manager",
  inventory_manager: "Inventory Manager",
  support: "Customer Support",
  marketing: "Marketing Manager",
};

/** Module-level permissions enforced on the server (RBAC). */
export const PERMISSIONS: Record<Role, string[]> = {
  super_admin: ["*"],
  admin: [
    "products", "categories", "collections", "orders", "customers",
    "inventory", "coupons", "reviews", "returns", "media", "content",
    "reports", "settings", "notifications", "support", "dashboard", "subscribers",
  ],
  manager: [
    "products", "categories", "collections", "orders", "customers",
    "inventory", "reviews", "returns", "reports", "notifications", "dashboard",
  ],
  product_manager: [
    "products", "categories", "collections", "inventory", "media",
    "reviews", "dashboard",
  ],
  order_manager: ["orders", "customers", "returns", "notifications", "dashboard"],
  inventory_manager: ["inventory", "products", "dashboard"],
  support: ["support", "orders", "customers", "returns", "notifications", "dashboard"],
  marketing: ["coupons", "content", "media", "subscribers", "reports", "dashboard"],
};

export function can(role: string, module: string): boolean {
  const perms = PERMISSIONS[role as Role];
  if (!perms) return false;
  return perms.includes("*") || perms.includes(module);
}

/* ------------------------------------------------------------------ */

export interface IAdminUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  active: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
}

const adminUserSchema = new Schema<IAdminUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: "admin" },
    active: { type: Boolean, default: true },
    lastLoginAt: Date,
  },
  { timestamps: true },
);

export interface ICategory extends Document {
  name: string;
  nameBn: string;
  slug: string;
  parentId: string | null;
  description: string;
  image: string;
  banner: string;
  sortOrder: number;
  active: boolean;
  audience: "women" | "men" | "kids" | "unisex";
  seo: { title: string; description: string; keywords: string };
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    nameBn: { type: String, default: "" },
    slug: { type: String, required: true, unique: true },
    parentId: { type: String, default: null },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    banner: { type: String, default: "" },
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    audience: { type: String, enum: ["women", "men", "kids", "unisex"], default: "unisex" },
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      keywords: { type: String, default: "" },
    },
  },
  { timestamps: true },
);

export interface ICollection extends Document {
  name: string;
  slug: string;
  description: string;
  coverImage: string;
  type: string;
  season: string;
  scheduledFrom?: Date;
  scheduledTo?: Date;
  active: boolean;
  productIds: string[];
}

const collectionSchema = new Schema<ICollection>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    type: { type: String, default: "collection" },
    season: { type: String, default: "" },
    scheduledFrom: Date,
    scheduledTo: Date,
    active: { type: Boolean, default: true },
    productIds: { type: [String], default: [] },
  },
  { timestamps: true },
);

/* ------------------------------------------------------------------ */

export interface IVariant {
  size: string;
  color: string;
  colorHex: string;
  fabric: string;
  material: string;
  sku: string;
  priceDelta: number;
  stock: number;
}

export type ProductStatus = "draft" | "published" | "scheduled";

export interface IProduct extends Document {
  name: string;
  nameBn: string;
  slug: string;
  sku: string;
  barcode: string;
  description: string;
  regularPrice: number;
  salePrice: number;
  costPrice: number;
  images: string[];
  video: string;
  categoryId: string;
  subcategory: string;
  collectionId: string;
  brand: string;
  tags: string[];
  featured: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  trending: boolean;
  relatedIds: string[];
  status: ProductStatus;
  publishedAt?: Date;
  lowStockThreshold: number;
  ratingAvg: number;
  ratingCount: number;
  variants: IVariant[];
  seo: { title: string; description: string; keywords: string; slug: string };
}

const variantSchema = new Schema<IVariant>(
  {
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    colorHex: { type: String, default: "" },
    fabric: { type: String, default: "" },
    material: { type: String, default: "" },
    sku: { type: String, default: "" },
    priceDelta: { type: Number, default: 0 },
    stock: { type: Number, default: 0 },
  },
  { _id: false },
);

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    nameBn: { type: String, default: "" },
    slug: { type: String, required: true, unique: true },
    sku: { type: String, default: "" },
    barcode: { type: String, default: "" },
    description: { type: String, default: "" },
    regularPrice: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0, min: 0 },
    images: { type: [String], default: [] },
    video: { type: String, default: "" },
    categoryId: { type: String, default: "" },
    subcategory: { type: String, default: "" },
    collectionId: { type: String, default: "" },
    brand: { type: String, default: "RUPVELLE" },
    tags: { type: [String], default: [] },
    featured: { type: Boolean, default: false },
    newArrival: { type: Boolean, default: false },
    bestSeller: { type: Boolean, default: false },
    trending: { type: Boolean, default: false },
    relatedIds: { type: [String], default: [] },
    status: { type: String, enum: ["draft", "published", "scheduled"], default: "draft" },
    publishedAt: Date,
    lowStockThreshold: { type: Number, default: 5 },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    variants: { type: [variantSchema], default: [] },
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      keywords: { type: String, default: "" },
      slug: { type: String, default: "" },
    },
  },
  { timestamps: true },
);

/* ------------------------------------------------------------------ */

export const ORDER_STATUSES = [
  "Pending", "Processing", "Packed", "Shipped", "Delivered",
  "Cancelled", "Returned", "Refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface IOrderItem {
  productId: string;
  name: string;
  size: string;
  color: string;
  qty: number;
  price: number;
  costPrice: number;
  categoryName: string;
  variantIndex: number;
}

export interface IOrder extends Document {
  orderNo: string;
  customer: { name: string; email: string; phone: string };
  shippingAddress: { name: string; phone: string; address: string; city: string; zone: string };
  items: IOrderItem[];
  subtotal: number;
  discount: number;
  shippingCharge: number;
  total: number;
  paymentMethod: string;
  paymentStatus: "Paid" | "Unpaid" | "Failed" | "Refunded";
  status: OrderStatus;
  statusHistory: { status: string; at: Date; note: string; by: string }[];
  trackingNumber: string;
  courier: string;
  notes: string;
  couponCode: string;
  source: "admin" | "store" | "system";
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0 },
    categoryName: { type: String, default: "" },
    variantIndex: { type: Number, default: -1 },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder>(
  {
    orderNo: { type: String, required: true, unique: true },
    customer: {
      name: { type: String, required: true },
      email: { type: String, default: "" },
      phone: { type: String, required: true },
    },
    shippingAddress: {
      name: { type: String, default: "" },
      phone: { type: String, default: "" },
      address: { type: String, default: "" },
      city: { type: String, default: "" },
      zone: { type: String, default: "outside" },
    },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    shippingCharge: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, default: "cod" },
    paymentStatus: {
      type: String,
      enum: ["Paid", "Unpaid", "Failed", "Refunded"],
      default: "Unpaid",
    },
    status: { type: String, enum: ORDER_STATUSES, default: "Pending" },
    statusHistory: {
      type: [
        {
          status: { type: String, default: "" },
          at: { type: Date, default: Date.now },
          note: { type: String, default: "" },
          by: { type: String, default: "" },
          _id: false,
        },
      ],
      default: [],
    },
    trackingNumber: { type: String, default: "" },
    courier: { type: String, default: "" },
    notes: { type: String, default: "" },
    couponCode: { type: String, default: "" },
    source: { type: String, enum: ["admin", "store", "system"], default: "admin" },
  },
  { timestamps: true },
);

/* ------------------------------------------------------------------ */

export interface ICustomer extends Document {
  name: string;
  email: string;
  phone: string;
  addresses: { label: string; name: string; phone: string; address: string; city: string }[];
  notes: string;
  blocked: boolean;
  createdAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    name: { type: String, required: true },
    email: { type: String, default: "" },
    phone: { type: String, required: true, unique: true },
    addresses: {
      type: [
        {
          label: { type: String, default: "" },
          name: { type: String, default: "" },
          phone: { type: String, default: "" },
          address: { type: String, default: "" },
          city: { type: String, default: "" },
          _id: false,
        },
      ],
      default: [],
    },
    notes: { type: String, default: "" },
    blocked: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export interface ICoupon extends Document {
  code: string;
  type: "percent" | "fixed" | "free_shipping";
  value: number;
  minOrder: number;
  expiry?: Date;
  usageLimit: number;
  usedCount: number;
  active: boolean;
  description: string;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ["percent", "fixed", "free_shipping"], default: "percent" },
    value: { type: Number, default: 0, min: 0 },
    minOrder: { type: Number, default: 0, min: 0 },
    expiry: Date,
    usageLimit: { type: Number, default: 0 },
    usedCount: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    description: { type: String, default: "" },
  },
  { timestamps: true },
);

export interface IReview extends Document {
  productId: string;
  productName: string;
  customerName: string;
  rating: number;
  title: string;
  body: string;
  status: "pending" | "approved" | "rejected";
  reply: string;
  verifiedPurchase: boolean;
}

const reviewSchema = new Schema<IReview>(
  {
    productId: { type: String, required: true },
    productName: { type: String, default: "" },
    customerName: { type: String, default: "" },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: "" },
    body: { type: String, default: "" },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    reply: { type: String, default: "" },
    verifiedPurchase: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export interface IReturnRequest extends Document {
  orderId: string;
  orderNo: string;
  customerName: string;
  customerPhone: string;
  itemSummary: string;
  type: "return" | "exchange" | "refund";
  reason: string;
  condition: string;
  status: "requested" | "approved" | "rejected" | "completed";
  refundStatus: "none" | "pending" | "done";
  exchangeOrderId: string;
  adminNote: string;
}

const returnSchema = new Schema<IReturnRequest>(
  {
    orderId: { type: String, required: true },
    orderNo: { type: String, default: "" },
    customerName: { type: String, default: "" },
    customerPhone: { type: String, default: "" },
    itemSummary: { type: String, default: "" },
    type: { type: String, enum: ["return", "exchange", "refund"], default: "return" },
    reason: { type: String, default: "" },
    condition: { type: String, default: "" },
    status: {
      type: String,
      enum: ["requested", "approved", "rejected", "completed"],
      default: "requested",
    },
    refundStatus: { type: String, enum: ["none", "pending", "done"], default: "none" },
    exchangeOrderId: { type: String, default: "" },
    adminNote: { type: String, default: "" },
  },
  { timestamps: true },
);

export interface ITicket extends Document {
  subject: string;
  customer: { name: string; email: string; phone: string };
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "normal" | "high" | "urgent";
  replies: { from: string; body: string; at: Date }[];
}

const ticketSchema = new Schema<ITicket>(
  {
    subject: { type: String, required: true },
    customer: {
      name: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
    },
    message: { type: String, default: "" },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "closed"],
      default: "open",
    },
    priority: { type: String, enum: ["low", "normal", "high", "urgent"], default: "normal" },
    replies: {
      type: [
        {
          from: { type: String, default: "" },
          body: { type: String, default: "" },
          at: { type: Date, default: Date.now },
          _id: false,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export interface INotification extends Document {
  type: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
}

const notificationSchema = new Schema<INotification>(
  {
    type: { type: String, default: "info" },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    link: { type: String, default: "" },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export interface IMedia extends Document {
  url: string;
  type: "image" | "video" | "model" | "other";
  title: string;
  category: string;
  sizeBytes: number;
}

const mediaSchema = new Schema<IMedia>(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ["image", "video", "model", "other"], default: "image" },
    title: { type: String, default: "" },
    category: { type: String, default: "general" },
    sizeBytes: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export interface ISetting extends Document {
  key: string;
  value: unknown;
}

const settingSchema = new Schema<ISetting>(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

export interface IAuditLog extends Document {
  actor: string;
  role: string;
  action: string;
  entity: string;
  entityId: string;
  details: string;
  ip: string;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actor: { type: String, default: "" },
    role: { type: String, default: "" },
    action: { type: String, required: true },
    entity: { type: String, default: "" },
    entityId: { type: String, default: "" },
    details: { type: String, default: "" },
    ip: { type: String, default: "" },
  },
  { timestamps: true },
);

export interface ILoginLog extends Document {
  email: string;
  success: boolean;
  reason: string;
  ip: string;
  userAgent: string;
}

const loginLogSchema = new Schema<ILoginLog>(
  {
    email: { type: String, default: "" },
    success: { type: Boolean, required: true },
    reason: { type: String, default: "" },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true },
);

export interface IPageContent extends Document {
  slug: string;
  title: string;
  body: string;
  status: "draft" | "published";
}

const pageContentSchema = new Schema<IPageContent>(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, default: "" },
    body: { type: String, default: "" },
    status: { type: String, enum: ["draft", "published"], default: "published" },
  },
  { timestamps: true },
);

export interface ISubscriber extends Document {
  email: string;
  active: boolean;
}

const subscriberSchema = new Schema<ISubscriber>(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export interface IInventoryLog extends Document {
  productId: string;
  productName: string;
  variantLabel: string;
  delta: number;
  before: number;
  after: number;
  reason: string;
  by: string;
}

const inventoryLogSchema = new Schema<IInventoryLog>(
  {
    productId: { type: String, required: true },
    productName: { type: String, default: "" },
    variantLabel: { type: String, default: "" },
    delta: { type: Number, required: true },
    before: { type: Number, required: true },
    after: { type: Number, required: true },
    reason: { type: String, default: "" },
    by: { type: String, default: "" },
  },
  { timestamps: true },
);

/* ------------------------------------------------------------------ */

export const AdminUser = models.AdminUser || model<IAdminUser>("AdminUser", adminUserSchema);
export const Category = models.Category || model<ICategory>("Category", categorySchema);
export const Collection = models.Collection || model<ICollection>("Collection", collectionSchema);
export const Product = models.Product || model<IProduct>("Product", productSchema);
export const Order = models.Order || model<IOrder>("Order", orderSchema);
export const Customer = models.Customer || model<ICustomer>("Customer", customerSchema);
export const Coupon = models.Coupon || model<ICoupon>("Coupon", couponSchema);
export const Review = models.Review || model<IReview>("Review", reviewSchema);
export const ReturnRequest =
  models.ReturnRequest || model<IReturnRequest>("ReturnRequest", returnSchema);
export const Ticket = models.Ticket || model<ITicket>("Ticket", ticketSchema);
export const Notification =
  models.Notification || model<INotification>("Notification", notificationSchema);
export const Media = models.Media || model<IMedia>("Media", mediaSchema);
export const Setting = models.Setting || model<ISetting>("Setting", settingSchema);
export const AuditLog = models.AuditLog || model<IAuditLog>("AuditLog", auditLogSchema);
export const LoginLog = models.LoginLog || model<ILoginLog>("LoginLog", loginLogSchema);
export const PageContent =
  models.PageContent || model<IPageContent>("PageContent", pageContentSchema);
export const Subscriber = models.Subscriber || model<ISubscriber>("Subscriber", subscriberSchema);
export const InventoryLog =
  models.InventoryLog || model<IInventoryLog>("InventoryLog", inventoryLogSchema);
