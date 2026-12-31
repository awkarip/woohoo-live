export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-5 flex min-h-15 flex-wrap items-center justify-between gap-3 border-b border-line bg-card px-4 py-2.5 sm:px-6">
      <h1 className="text-lg font-bold">{title}</h1>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </header>
  );
}

export function PageBody({ children }: { children: React.ReactNode }) {
  return <div className="space-y-5 px-4 pb-16 sm:px-6">{children}</div>;
}
