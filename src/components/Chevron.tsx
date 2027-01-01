import { Icon } from "./Icon";

/** Tanda buka tutup. Saat tertutup menunjuk ke kanan, saat terbuka ke bawah. `className` mengatur putarannya. */
export function Chevron({ className = "" }: { className?: string }) {
  return <Icon name="chevron" className={`inline-block !size-3.5 -rotate-90 text-muted transition-transform motion-reduce:transition-none ${className}`} />;
}
