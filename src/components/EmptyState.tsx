export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-card px-5 py-8 text-center text-muted">
      <p>{title}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}
