import Link from "next/link";

export interface Kpi {
  title: string;
  value: string;
  /** Boleh kosong. */
  note: string;
  /** Membuka rincian di balik angkanya. */
  href?: string;
}

/** Angka utama halaman dalam satu panel. Garis pemisahnya adalah latar yang terlihat di sela kotaknya. */
export function KpiGrid({ cards }: { cards: Kpi[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
      {cards.map((card) => (
        <div key={card.title} className={`relative min-w-0 bg-card px-4 py-3 max-xl:last:odd:col-span-2 sm:px-5 ${card.href ? "hover:bg-page" : ""}`}>
          <dt className="text-[13px] text-muted">
            {card.href ? (
              <Link href={card.href} className="after:absolute after:inset-0">
                {card.title}
              </Link>
            ) : (
              card.title
            )}
          </dt>
          <dd className="mt-0.5 text-base font-bold tabular-nums sm:text-xl">{card.value}</dd>
          {card.note && <dd className="text-xs text-muted">{card.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
