const CONTROL = "mt-1 block min-h-11 w-full rounded-lg border border-field bg-card px-3 text-base text-ink file:mr-3 file:h-10 file:font-semibold";

export function TextField({ label, ...input }: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="block font-medium text-muted">
      {label}
      <input type="text" autoComplete="off" {...input} className={CONTROL} />
    </label>
  );
}

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  label: string;
  name: string;
  defaultValue: string;
  options?: readonly SelectOption[];
  /** Pilihan yang dikelompokkan, dipakai menggantikan `options`. */
  groups?: { label: string; options: SelectOption[] }[];
  /** Pilihan kosong di awal. */
  placeholder?: string;
  required?: boolean;
}

const renderOptions = (options: readonly SelectOption[]) =>
  options.map((option) => (
    <option key={option.value} value={option.value}>
      {option.label}
    </option>
  ));

export function SelectField({ label, name, defaultValue, options = [], groups = [], placeholder, required = true }: SelectFieldProps) {
  return (
    <label className="block font-medium text-muted">
      {label}
      <select name={name} defaultValue={defaultValue} required={required} className={CONTROL}>
        {placeholder && <option value="">{placeholder}</option>}
        {renderOptions(options)}
        {groups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {renderOptions(group.options)}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function TextAreaField({ label, ...input }: { label: string } & React.ComponentProps<"textarea">) {
  return (
    <label className="block font-medium text-muted">
      {label}
      <textarea autoComplete="off" {...input} className={`${CONTROL} py-2 tabular-nums`} />
    </label>
  );
}
