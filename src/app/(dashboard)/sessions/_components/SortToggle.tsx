export type SortBy = "schedule" | "name";

interface SortToggleProps {
  value: SortBy;
  onChange: (value: SortBy) => void;
  onMarkAll: () => void;
}

const OPTIONS: { value: SortBy; label: string }[] = [
  { value: "schedule", label: "Urut jam" },
  { value: "name", label: "Urut nama" },
];

/** Urutan tidak disimpan di URL, karena pindah URL akan menghapus isian. */
export function SortToggle({ value, onChange, onMarkAll }: SortToggleProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Urutan" className="inline-flex rounded-lg bg-[#f0f0f3] p-0.5">
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className="cursor-pointer rounded-md px-3 py-1.5 font-medium whitespace-nowrap text-muted aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-sm"
          >
            {option.label}
          </button>
        ))}
      </div>
      <button type="button" onClick={onMarkAll} className="min-h-9 cursor-pointer rounded-lg border border-line px-3 font-semibold hover:border-muted">
        Tandai semua hadir
      </button>
    </div>
  );
}
