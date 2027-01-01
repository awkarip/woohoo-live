import { ThemeToggle } from "./ThemeToggle";

interface PageHeaderProps {
  /** Nama grup di menu samping, kalau halamannya ada di dalam grup. */
  section?: string;
  title: string;
  children?: React.ReactNode;
}

export function PageHeader({ section, title, children }: PageHeaderProps) {
  return (
    <header className="mb-3 flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-1 sm:px-6 print:hidden">
      <h1 className="text-xl font-bold">
        {section && <span className="font-medium text-muted">{section} / </span>}
        {title}
      </h1>
      <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
        {children}
        <span className="max-md:hidden">
          <ThemeToggle />
        </span>
      </div>
    </header>
  );
}

export function PageBody({ children }: { children: React.ReactNode }) {
  return <div className="space-y-5 px-4 pb-16 sm:px-6 print:p-0">{children}</div>;
}
