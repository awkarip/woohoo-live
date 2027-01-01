import { Chevron } from "./Chevron";

interface FoldProps {
  title: string;
  note?: string;
  children: React.ReactNode;
}

/** Bagian yang dilipat, untuk daftar panjang yang jarang dibuka. */
export function Fold({ title, note, children }: FoldProps) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-baseline gap-2 py-2 hover:text-accent [&::-webkit-details-marker]:hidden">
        <Chevron className="self-center group-open:rotate-0" />
        <span className="font-semibold">{title}</span>
        {note && <span className="text-xs text-muted">{note}</span>}
      </summary>
      {children}
    </details>
  );
}
