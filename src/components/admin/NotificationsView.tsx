"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { api, fmtDate, type AdminNotification } from "./api";
import { Badge, Btn, Card, Empty, PageHead, Spinner, useToast } from "./ui";
import { useLang } from "./lang";

export default function NotificationsView({ onReadChange }: { onReadChange?: () => void }) {
  const { t } = useLang();
  const toast = useToast();
  const [items, setItems] = useState<AdminNotification[] | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api.get<{ items: AdminNotification[]; unread: number }>("/notifications");
      setItems(d.items);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { void load(); }, [load]);

  const markAll = async () => {
    await api.post("/notifications", { all: true });
    toast.push("সব notification read হয়েছে");
    void load();
    onReadChange?.();
  };

  const markOne = async (id: string) => {
    await api.patch(`/notifications/${id}`, { read: true });
    void load();
    onReadChange?.();
  };

  return (
    <div>
      <PageHead
        title={t("notifications")}
        sub="নতুন order, low stock, return request সহ সব admin notification।"
        actions={<Btn variant="outline" onClick={markAll}><CheckCheck className="h-4 w-4" aria-hidden="true" /> সব read করুন</Btn>}
      />
      {!items ? <Spinner /> : items.length === 0 ? (
        <Card><Empty title="কোনো notification নেই" sub="নতুন order বা stock alert এলে এখানে দেখা যাবে।" /></Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card key={n._id} className={`flex items-start gap-3 p-4 ${n.read ? "opacity-70" : ""}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${n.read ? "bg-beige text-charcoal/50" : "bg-gold/20 text-maroon"}`}>
                <Bell className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <b className="text-[#33251B]">{n.title}</b>
                  <Badge tone={n.read ? "gray" : "gold"}>{n.read ? "Read" : "New"}</Badge>
                  <span className="text-xs text-charcoal/45">{fmtDate(n.createdAt)}</span>
                </p>
                {n.body && <p className="mt-0.5 text-sm text-charcoal/65">{n.body}</p>}
              </div>
              {!n.read && (
                <Btn variant="outline" onClick={() => void markOne(n._id)}>Read</Btn>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
