interface CardProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function Card({ title, subtitle, action, children }: CardProps) {
  return (
    <section className="min-w-0 rounded-xl border border-line bg-card p-4 sm:p-5">
      {title && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className={`min-w-0 flex-1 ${subtitle ? "basis-60" : "basis-36"}`}>
            <h2 className="text-[15px] font-bold">{title}</h2>
            {subtitle && <p className="text-[13px] text-muted">{subtitle}</p>}
          </div>
          {/* Dibungkus, karena tombol dialog juga membawa Toast yang ikut dihitung flexbox. */}
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
