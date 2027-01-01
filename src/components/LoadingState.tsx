const BLOCK = "rounded-xl border border-line bg-card motion-safe:animate-pulse";

/** Kerangka halaman, supaya isinya tidak meloncat saat datanya datang. */
export function LoadingState() {
  return (
    <div role="status" className="space-y-5 px-4 pt-5 sm:px-6">
      <span className="sr-only">Memuat data...</span>
      <div aria-hidden className="h-7 w-48 rounded-lg bg-line motion-safe:animate-pulse" />
      <div aria-hidden className={`${BLOCK} h-20`} />
      <div aria-hidden className={`${BLOCK} h-96`} />
    </div>
  );
}
