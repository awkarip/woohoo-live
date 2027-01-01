"use client";

import { useState } from "react";
import { Card } from "@/components/Card";
import { TextField } from "@/components/Field";
import type { LiveReport } from "@/domain/live-report";

const OPTIONS = [
  { value: "no", label: "Tidak ada" },
  { value: "yes", label: "Ada" },
] as const;

/** Sengaja tidak dipilihkan dulu, supaya host benar-benar mengeceknya. */
export function ViolationField({ report }: { report: LiveReport | null }) {
  const [choice, setChoice] = useState(report ? (report.violation ? "yes" : "no") : "");
  return (
    <Card title="Pelanggaran" subtitle="Lihat bagian paling bawah di tab Rewards.">
      <div role="radiogroup" aria-label="Pelanggaran" className="grid grid-cols-2 gap-3">
        {OPTIONS.map(({ value, label }) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-field px-3 font-medium has-checked:border-accent has-checked:bg-accent-soft">
            <input type="radio" name="hasViolation" value={value} checked={choice === value} onChange={() => setChoice(value)} required className="size-4 accent-accent" />
            {label}
          </label>
        ))}
      </div>
      {choice === "yes" && (
        <div className="mt-3">
          <TextField label="Pelanggarannya apa" name="violation" maxLength={200} defaultValue={report?.violation} required />
        </div>
      )}
    </Card>
  );
}
