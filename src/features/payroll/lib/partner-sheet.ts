import type { AgentRow, CreatorRow } from "@/domain/creator";
import type { ExcelSheet, ExcelValue } from "@/lib/excel";

const total = <T>(rows: T[], pick: (row: T) => number) => rows.reduce((sum, row) => sum + pick(row), 0);

export function creatorSheet(rows: CreatorRow[]): ExcelSheet {
  return {
    name: "Host Luar",
    columns: [
      { title: "Host", kind: "text", width: 22 },
      { title: "Username", kind: "text", width: 22 },
      { title: "Sub agent", kind: "text", width: 22 },
      { title: "Berlian", kind: "whole", width: 14 },
      { title: "Hari live", kind: "whole", width: 11 },
      { title: "Jam live", kind: "duration", width: 11 },
      { title: "Tier", kind: "whole", width: 8 },
      { title: "Komisi diterima", kind: "rupiah", width: 18 },
      { title: "Bonus", kind: "rupiah", width: 18 },
      { title: "Dibayar", kind: "date", width: 13 },
      { title: "Catatan", kind: "text", width: 30 },
    ],
    rows: rows.map(({ creator, agentName, input, bonus, paid }): ExcelValue[] => [
      creator.name, creator.username, agentName, input.diamonds, input.days, input.liveMin, bonus.tier, input.commission, bonus.net, paid?.date ?? null, input.note,
    ]),
    footer: rows.length
      ? [["Total", null, null, total(rows, (r) => r.input.diamonds), null, null, null, total(rows, (r) => r.input.commission), total(rows, (r) => r.bonus.net), null, null]]
      : [],
  };
}

export function agentSheet(rows: AgentRow[]): ExcelSheet {
  return {
    name: "Sub Agent",
    columns: [
      { title: "Sub agent", kind: "text", width: 24 },
      { title: "Dibina oleh", kind: "text", width: 24 },
      { title: "Jumlah host", kind: "whole", width: 12 },
      { title: "Berlian", kind: "whole", width: 14 },
      { title: "Komisi diterima", kind: "rupiah", width: 18 },
      { title: "Bonus host", kind: "rupiah", width: 18 },
      { title: "Bayaran agen", kind: "rupiah", width: 18 },
      { title: "Dibayar", kind: "date", width: 13 },
      { title: "Catatan", kind: "text", width: 30 },
    ],
    rows: rows.map((r): ExcelValue[] => [
      r.agent.name, r.parentName, r.creators, r.diamonds, r.commission, r.bonus, r.paid?.net ?? r.input.amount, r.paid?.date ?? null, r.input.note,
    ]),
  };
}
