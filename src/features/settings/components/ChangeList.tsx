import type { ChangeEntry, ChangeItem } from "../lib/describe-change";
import { formatStamp } from "../lib/describe-change";

/** Yang lebih dari ini dilipat, supaya menyimpan jadwal seminggu tidak memenuhi layar. */
const VISIBLE = 2;

function Items({ items }: { items: ChangeItem[] }) {
  return (
    <ul className="space-y-0.5">
      {items.map(({ title, details }, i) => (
        <li key={i} className="break-words">
          {title && <span>{title}</span>}
          {details.length > 0 && <span className="text-muted">{title && " · "}{details.join(" · ")}</span>}
        </li>
      ))}
    </ul>
  );
}

export function ChangeList({ entries, actors }: { entries: ChangeEntry[]; actors: Map<string, string> }) {
  return (
    <ul className="divide-y divide-line">
      {entries.map(({ id, at, actorId, subject, verb, items }) => (
        <li key={id} className="gap-x-4 py-2 sm:grid sm:grid-cols-[9.5rem_9rem_11rem_minmax(0,1fr)]">
          <span className="text-muted tabular-nums max-sm:mr-2">{formatStamp(at)}</span>
          <span className="max-sm:mr-2">{actorId ? (actors.get(actorId) ?? "Akun lama") : "Sistem"}</span>
          <b className="max-sm:block">{`${verb} ${items.length > 1 ? `${items.length} ` : ""}${subject}`}</b>
          <div className="min-w-0">
            <Items items={items.slice(0, VISIBLE)} />
            {items.length > VISIBLE && (
              <details>
                <summary className="cursor-pointer font-medium text-accent">{`${items.length - VISIBLE} lainnya`}</summary>
                <Items items={items.slice(VISIBLE)} />
              </details>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
