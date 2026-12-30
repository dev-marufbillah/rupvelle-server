"use client";

import {
  createContext, useCallback, useContext, useRef, useState,
  type ReactNode,
} from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";

/* ---------------- Toast ---------------- */

interface ToastMsg { id: number; text: string; tone: "ok" | "err" }
const ToastCtx = createContext<{ push: (text: string, tone?: "ok" | "err") => void }>({
  push: () => {},
});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const counter = useRef(0);
  const push = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = ++counter.current;
    setToasts((p) => [...p, { id, text, tone }]);
    window.setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[120] flex w-[min(92vw,360px)] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={
              "pointer-events-auto flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold shadow-xl " +
              (t.tone === "ok" ? "bg-maroon text-ivory" : "bg-[#A31621] text-white")
            }
          >
            {t.tone === "ok" ? (
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0">{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- Layout atoms ---------------- */

export function PageHead({
  title, sub, actions,
}: {
  title: string; sub?: string; actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-[28px] font-semibold leading-tight text-[#33251B]">{title}</h2>
        {sub && <p className="mt-0.5 max-w-2xl text-sm leading-relaxed text-charcoal/60">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-[#E7DECD] bg-white shadow-sm ${className}`}>{children}</div>
  );
}

export function Spinner({ label = "" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-14 text-sm font-semibold text-charcoal/60">
      <Loader2 className="h-5 w-5 animate-spin text-gold" aria-hidden="true" />
      {label || "লোড হচ্ছে…"}
    </div>
  );
}

export function Empty({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="font-display text-xl font-semibold text-[#33251B]">{title}</p>
      {sub && <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-charcoal/55">{sub}</p>}
    </div>
  );
}

/* ---------------- Form atoms ---------------- */

export const inputCls =
  "w-full rounded-lg border border-[#E7DECD] bg-white px-3 py-2 text-sm text-charcoal outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/25";

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">{label}</span>
      {children}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6.5 w-11.5 shrink-0 rounded-full transition ${checked ? "bg-maroon" : "bg-charcoal/25"}`}
      style={{ height: 26, width: 46 }}
    >
      <span
        className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[23px]" : "left-[3px]"}`}
      />
    </button>
  );
}

export function CheckRow({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-charcoal/75">
      <input
        type="checkbox" checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[#7A1E2B]"
      />
      {label}
    </label>
  );
}

/* ---------------- Buttons & badges ---------------- */

const btnBase =
  "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition disabled:opacity-50 disabled:pointer-events-none";

export function Btn({
  children, onClick, variant = "primary", type = "button", disabled, className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "gold" | "outline" | "danger" | "ghost";
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const styles = {
    primary: "bg-maroon text-ivory hover:bg-gold hover:text-maroon",
    gold: "bg-gold text-maroon hover:bg-maroon hover:text-ivory",
    outline: "border border-maroon/25 text-maroon hover:border-gold hover:text-gold",
    danger: "bg-[#A31621] text-white hover:opacity-85",
    ghost: "text-charcoal/65 hover:bg-black/5 hover:text-maroon",
  }[variant];
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${btnBase} ${styles} ${className}`}>
      {children}
    </button>
  );
}

export function IconBtn({
  children, onClick, label, danger, disabled,
}: {
  children: ReactNode; onClick?: () => void; label: string; danger?: boolean; disabled?: boolean;
}) {
  return (
    <button
      type="button" onClick={onClick} aria-label={label} title={label} disabled={disabled}
      className={
        "rounded-full p-2 transition disabled:opacity-40 " +
        (danger ? "text-charcoal/55 hover:bg-red-50 hover:text-[#A31621]" : "text-charcoal/55 hover:bg-beige hover:text-maroon")
      }
    >
      {children}
    </button>
  );
}

const TONES: Record<string, string> = {
  gray: "bg-charcoal/10 text-charcoal/70",
  gold: "bg-gold/20 text-[#8A6D3B]",
  maroon: "bg-maroon text-ivory",
  green: "bg-emerald-100 text-emerald-800",
  red: "bg-red-100 text-red-800",
  blue: "bg-blue-100 text-blue-800",
  amber: "bg-amber-100 text-amber-800",
};

export function Badge({ tone = "gray", children }: { tone?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${TONES[tone] || TONES.gray}`}>
      {children}
    </span>
  );
}

export const ORDER_TONES: Record<string, string> = {
  Pending: "amber",
  Processing: "blue",
  Packed: "blue",
  Shipped: "gold",
  Delivered: "green",
  Cancelled: "red",
  Returned: "amber",
  Refunded: "red",
};

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
            fill={i <= Math.round(value) ? "#C6A15B" : "none"}
            stroke="#C6A15B" strokeWidth="1.6"
          />
        </svg>
      ))}
    </span>
  );
}

/* ---------------- Modal & confirm ---------------- */

export function Modal({
  open, onClose, title, children, wide,
}: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-[#04180F]/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={`relative z-10 flex max-h-[92svh] w-full ${wide ? "max-w-3xl" : "max-w-lg"} flex-col overflow-hidden rounded-t-2xl bg-[#FBF8F1] shadow-2xl sm:rounded-2xl`}
      >
        <div className="flex items-center justify-between border-b border-[#E7DECD] px-5 py-4">
          <h3 className="font-display text-xl font-semibold text-[#33251B]">{title}</h3>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="rounded-full p-1.5 text-charcoal/60 transition hover:bg-black/5">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({
  open, title, body, confirmLabel = "হ্যাঁ, নিশ্চিত করুন", onConfirm, onCancel, busy,
}: {
  open: boolean; title: string; body: string; confirmLabel?: string;
  onConfirm: () => void; onCancel: () => void; busy?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#04180F]/60 backdrop-blur-sm" onClick={onCancel} aria-hidden="true" />
      <div role="alertdialog" aria-modal="true" aria-label={title} className="relative z-10 w-full max-w-sm rounded-2xl bg-[#FBF8F1] p-6 shadow-2xl">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-[#A31621]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </span>
        <h3 className="font-display mt-3 text-xl font-semibold text-[#33251B]">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-charcoal/65">{body}</p>
        <div className="mt-5 flex gap-2">
          <Btn variant="danger" onClick={onConfirm} disabled={busy} className="flex-1">{confirmLabel}</Btn>
          <Btn variant="outline" onClick={onCancel} disabled={busy}>বাতিল</Btn>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Pagination ---------------- */

export function Pagination({
  page, pages, total, onPage,
}: {
  page: number; pages: number; total: number; onPage: (p: number) => void;
}) {
  if (pages <= 1) return <p className="px-1 py-3 text-xs font-semibold text-charcoal/50">মোট {total}টি</p>;
  return (
    <div className="flex items-center justify-between px-1 py-3">
      <p className="text-xs font-semibold text-charcoal/55">
        পৃষ্ঠা {page} / {pages} · মোট {total}টি
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="আগের পৃষ্ঠা"
          className="rounded-full border border-maroon/25 p-2 text-maroon transition hover:border-gold hover:text-gold disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="পরের পৃষ্ঠা"
          className="rounded-full border border-maroon/25 p-2 text-maroon transition hover:border-gold hover:text-gold disabled:opacity-35"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ---------------- Table shell ---------------- */

export function Th({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <th className={`px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.12em] text-charcoal/50 ${className}`}>
      {children}
    </th>
  );
}

export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle text-sm text-charcoal/80 ${className}`}>{children}</td>;
}

export function errSafe(message: string, push: (t: string, tone?: "ok" | "err") => void) {
  push(message, "err");
}
