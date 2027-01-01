import { useState } from "react";
import type { PersonKind } from "@/domain/attendance";
import { cellKey } from "@/domain/schedule";

export type Cells = Record<string, string>;

/** Hanya menyimpan kotak yang isinya berbeda dari yang tersimpan. */
export function useScheduleDrafts(saved: Cells) {
  const [drafts, setDrafts] = useState<Cells>({});
  const textOf = (personId: string, date: string): string => {
    const key = cellKey(personId, date);
    return drafts[key] ?? saved[key] ?? "";
  };
  const edit = (changes: { kind: PersonKind; personId: string; date: string; text: string }[]) =>
    setDrafts((current) => {
      const next = { ...current };
      for (const { personId, date, text } of changes) {
        const key = cellKey(personId, date);
        if (text.trim() === (saved[key] ?? "")) delete next[key];
        else next[key] = text;
      }
      return next;
    });
  return { textOf, edit, isChanged: (personId: string, date: string) => cellKey(personId, date) in drafts, count: Object.keys(drafts).length, reset: () => setDrafts({}) };
}
