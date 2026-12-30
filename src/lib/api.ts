import { NextResponse } from "next/server";
import { connectDb, dbMode } from "./db";
import { ensureSeed } from "./seed";
import { Order, Product, type IVariant } from "./models";

/** Shared route helpers: boot (DB + seed), envelopes, pagination, CSV. */

export async function boot() {
  await connectDb();
  await ensureSeed();
  return dbMode();
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function err(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function readJson<T = Record<string, unknown>>(
  req: Request,
): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export interface ListQuery {
  page: number;
  limit: number;
  q: string;
  sort: string;
  dir: 1 | -1;
  skip: number;
}

export function listQuery(req: Request): ListQuery {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const limit = Math.min(
    200,
    Math.max(1, Number(url.searchParams.get("limit") || 20) || 20),
  );
  const dir = url.searchParams.get("dir") === "asc" ? 1 : -1;
  return {
    page,
    limit,
    q: (url.searchParams.get("q") || "").trim(),
    sort: url.searchParams.get("sort") || "createdAt",
    dir: dir as 1 | -1,
    skip: (page - 1) * limit,
  };
}

export function paged<T>(items: T[], total: number, q: ListQuery) {
  return {
    items,
    total,
    page: q.page,
    limit: q.limit,
    pages: Math.max(1, Math.ceil(total / q.limit)),
  };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const r of rows) lines.push(r.map(csvCell).join(","));
  return "﻿" + lines.join("\n");
}

export function csvResponse(filename: string, csv: string) {
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

export const VIP_THRESHOLD = 10000;

export function sanitizeVariants(input: unknown): IVariant[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 100).map((raw) => {
    const v = (raw || {}) as Record<string, unknown>;
    return {
      size: String(v.size || ""),
      color: String(v.color || ""),
      colorHex: String(v.colorHex || ""),
      fabric: String(v.fabric || ""),
      material: String(v.material || ""),
      sku: String(v.sku || ""),
      priceDelta: Number(v.priceDelta || 0) || 0,
      stock: Math.max(0, Math.round(Number(v.stock || 0) || 0)),
    };
  });
}

export async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let slug = slugify(base) || "product";
  let n = 2;
  for (;;) {
    const found = await Product.findOne({ slug }).lean();
    if (!found || String(found._id) === excludeId) return slug;
    slug = (slugify(base) || "product") + "-" + n++;
  }
}

export async function nextOrderNo(): Promise<string> {
  const n = (await Order.countDocuments()) + 1001;
  return "RV-" + n;
}

export function money(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}
