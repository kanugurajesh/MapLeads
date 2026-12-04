"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { motion } from "motion/react";
import type { ListRow } from "@/lib/repo";
import { Button, Card, Input, Select, api } from "./ui";

export function AddToListDialog({
  placeIds,
  onClose,
  onDone,
}: {
  placeIds: string[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [lists, setLists] = useState<ListRow[]>([]);
  const [target, setTarget] = useState<string>("new");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ lists: ListRow[] }>("/api/lists").then((r) => {
      setLists(r.lists);
      if (r.lists.length) setTarget(String(r.lists[0].id));
    });
  }, []);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      if (target === "new") {
        if (!name.trim()) throw new Error("Give the list a name.");
        const r = await api<{ id: number; added: number }>("/api/lists", { method: "POST", json: { name, placeIds } });
        onDone(`Created list “${name}” with ${r.added} leads.`);
      } else {
        const r = await api<{ added: number }>(`/api/lists/${target}/items`, { method: "POST", json: { placeIds } });
        const l = lists.find((x) => String(x.id) === target);
        onDone(`Added ${r.added} new leads to “${l?.name}” (${placeIds.length - r.added} were already there).`);
      }
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-[1250] grid place-items-center bg-slate-900/30 p-4"
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-sm"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 4, transition: { duration: 0.12 } }}
        transition={{ type: "spring", stiffness: 500, damping: 34 }}
      >
        <Card className="w-full p-5 space-y-4 shadow-xl">
          <div onClick={(e) => e.stopPropagation()} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Save {placeIds.length} leads to a list</h2>
              <button onClick={onClose} aria-label="Close">
                <X size={18} className="text-slate-500" />
              </button>
            </div>
            <Select className="w-full" value={target} onChange={(e) => setTarget(e.target.value)}>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.count})
                </option>
              ))}
              <option value="new">+ New list…</option>
            </Select>
            {target === "new" && (
              <Input autoFocus placeholder="e.g. Hyderabad hospitals - Q1 outreach" value={name} onChange={(e) => setName(e.target.value)} />
            )}
            {error && <p className="text-sm text-red-700">{error}</p>}
            <div className="flex justify-between items-center">
              <Link href="/lists" className="text-xs text-blue-600 hover:underline">
                Manage lists
              </Link>
              <Button variant="primary" onClick={save} disabled={busy}>
                Save
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
