import type { SchedulePerson } from "./ScheduleForm";

interface PersonPickerProps {
  person: SchedulePerson;
  /** Semua yang terdaftar, sudah dikelompokkan per divisi. */
  groups: SchedulePerson[][];
  disabled: boolean;
  onPick: (personId: string) => void;
}

/** Dropdown biasa, supaya daftarnya selalu muncul di semua browser dan HP, dan nama di luar daftar tidak bisa masuk. */
export function PersonPicker({ person, groups, disabled, onPick }: PersonPickerProps) {
  return (
    <select
      aria-label={`Ganti ${person.name}`}
      title="Pilih nama lain"
      value={person.personId}
      disabled={disabled}
      onChange={(event) => onPick(event.target.value)}
      className="h-full w-full min-w-0 cursor-pointer truncate rounded-sm bg-card text-base font-semibold text-ink hover:text-accent md:text-[13px]"
    >
      {groups.map((group) => (
        <optgroup key={group[0]?.division} label={group[0]?.division}>
          {group.map((p) => (
            <option key={p.personId} value={p.personId}>
              {p.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
