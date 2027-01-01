/** Riwayat perubahan. Isinya ditulis trigger database, aplikasi hanya membaca. */

export type ChangeAction = "INSERT" | "UPDATE" | "DELETE";
export type ChangeData = Record<string, unknown>;

export interface ChangeRow {
  id: number;
  /** Waktu lengkap dengan zonanya. Semua baris dari satu kali simpan sama persis. */
  at: string;
  /** null kalau dikerjakan sistem, contohnya impor. */
  actorId: string | null;
  table: string;
  action: ChangeAction;
  before: ChangeData | null;
  after: ChangeData | null;
}

export interface ChangeQuery {
  /** Kosong berarti semua. */
  tables: readonly string[];
  /** Hanya yang lebih lama dari ID ini. */
  before: number | null;
  limit: number;
}

export interface ChangeGroup extends Pick<ChangeRow, "at" | "actorId" | "table" | "action"> {
  id: number;
  rows: ChangeRow[];
}

const slotOf = (data: ChangeData | null) => `${String(data?.session_id)} ${String(data?.slot)}`;

/** Mengubah live menghapus hasil akunnya lalu menulisnya lagi. Pasangan itu dijadikan satu perubahan. */
function joinReplaced(rows: ChangeRow[]): ChangeRow[] {
  const removed = new Map(rows.filter((r) => r.table === "live_session_accounts" && r.action === "DELETE").map((r) => [`${r.at} ${slotOf(r.before)}`, r]));
  const used = new Set<number>();
  const joined = rows.map((row): ChangeRow => {
    const old = row.table === "live_session_accounts" && row.action === "INSERT" ? removed.get(`${row.at} ${slotOf(row.after)}`) : undefined;
    if (!old) return row;
    used.add(old.id);
    return { ...row, action: "UPDATE", before: old.before };
  });
  return joined.filter((row) => !used.has(row.id));
}

/** Menyimpan 17 jadwal sekaligus menjadi satu kelompok, bukan 17 baris. Urutannya tetap, terbaru di atas. */
export function groupChanges(rows: ChangeRow[]): ChangeGroup[] {
  const groups = new Map<string, ChangeGroup>();
  for (const row of joinReplaced(rows)) {
    const { id, at, actorId, table, action } = row;
    const key = [at, actorId, table, action].join("|");
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { id, at, actorId, table, action, rows: [row] });
  }
  return [...groups.values()];
}
