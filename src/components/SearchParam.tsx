"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

const WAIT_MS = 350;

interface SearchParamProps {
  label: string;
  param?: string;
  value: string;
  placeholder: string;
  /** Muncul sebagai pilihan saat mengetik. */
  suggestions?: string[];
}

/** Kotak cari yang menyimpan kata kuncinya di URL. Halaman yang sama hanya dimuat ulang isinya, jadi form yang terbuka tidak hilang. */
export function SearchParam({ label, param = "q", value, placeholder, suggestions }: SearchParamProps) {
  const listId = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Alamatnya berubah dari luar, misalnya lewat tombol kembali atau klik nama penerima.
  if (value !== shown) {
    setShown(value);
    setText(value);
  }

  const search = (next: string) => {
    clearTimeout(timer.current);
    const params = new URLSearchParams(searchParams);
    if (next.trim()) params.set(param, next.trim());
    else params.delete(param);
    params.delete("page");
    setShown(next.trim());
    router.replace(`${pathname}?${params}`, { scroll: false });
  };

  return (
    <form
      role="search"
      className="min-w-0 flex-1 basis-52 sm:max-w-72"
      onSubmit={(event) => {
        event.preventDefault();
        search(text);
      }}
    >
      <input
        type="search"
        list={suggestions && listId}
        autoComplete="off"
        aria-label={label}
        value={text}
        maxLength={80}
        placeholder={placeholder}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => search(next), WAIT_MS);
        }}
        className="min-h-9 w-full rounded-lg border border-line bg-card px-3 hover:border-muted text-base sm:text-sm"
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      )}
    </form>
  );
}
