"use client";

import { useState } from "react";
import { draftUsdWarnings, hasSecondAccount, type DraftErrors, type DraftField, type SessionDraft } from "@/domain/session-draft";
import type { DraftDispatch, PendingHost } from "../hooks/useSessionDrafts";
import { STATUS_OPTIONS } from "../lib/status-options";
import { accountOptions, type AccountOption } from "./EditSession";
import { manualRowId } from "./ManualEntry";

/** Lebar kolom di layar besar. Di layar kecil tiap host menjadi kartu. */
export const ROW_GRID =
  "grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-[minmax(70px,1fr)_118px_minmax(104px,1.3fr)_58px_58px_58px_74px_78px_62px_minmax(84px,1.2fr)_66px]";

const CONTROL =
  "min-h-10 w-full min-w-0 rounded-lg border bg-card px-2 xl:min-h-8 max-xl:text-base disabled:bg-page disabled:text-muted aria-invalid:border-accent aria-invalid:bg-danger-soft border-field";

interface CellProps {
  label: string;
  field: DraftField;
  draft: SessionDraft;
  errors: DraftErrors;
  hostName: string;
  onEdit: (field: DraftField, value: string) => void;
  disabled?: boolean;
  className?: string;
}

function Cell({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-0.5 block text-xs text-muted xl:sr-only">{label}</span>
      {children}
    </label>
  );
}

function controlProps({ label, field, draft, errors, hostName, onEdit, disabled }: CellProps) {
  return {
    value: draft[field],
    disabled,
    "aria-label": `${label} ${hostName}`,
    "aria-invalid": Boolean(errors[field]),
    title: errors[field],
    className: CONTROL,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onEdit(field, event.target.value),
  };
}

function InputCell({ hint, decimal, maxLength, ...cell }: CellProps & { hint?: string; decimal?: boolean; maxLength?: number }) {
  return (
    <Cell label={cell.label} className={cell.className}>
      <input type="text" autoComplete="off" maxLength={maxLength} inputMode={decimal ? "decimal" : undefined} placeholder={hint} {...controlProps(cell)} />
    </Cell>
  );
}

function SelectCell({ options, empty, ...cell }: CellProps & { options: { value: string; label: string }[]; empty: string }) {
  return (
    <Cell label={cell.label} className={cell.className}>
      <select {...controlProps(cell)}>
        <option value="">{empty}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Cell>
  );
}

interface HostRowProps {
  host: PendingHost;
  draft: SessionDraft;
  errors: DraftErrors;
  accounts: AccountOption[];
  dispatch: DraftDispatch;
}

export function HostRow({ host, draft, errors, accounts, dispatch }: HostRowProps) {
  const [secondOpen, setSecondOpen] = useState(false);
  const isAbsent = draft.status !== "" && draft.status !== "HADIR";
  const showSecond = !isAbsent && (secondOpen || hasSecondAccount(draft));
  const onEdit = (field: DraftField, value: string) => dispatch({ type: "edit", host, field, value });
  const cell = { draft, errors, hostName: host.name, onEdit };
  /** Kolom hasil live. Di HP disembunyikan kalau host tidak hadir. */
  const result = { ...cell, disabled: isAbsent, className: isAbsent ? "max-xl:hidden" : "" };

  const toggleSecond = () => {
    if (showSecond) dispatch({ type: "removeSecond", host });
    setSecondOpen(!showSecond);
  };
  const warnings = isAbsent ? [] : draftUsdWarnings(draft);
  const messages = [...new Set(Object.values(errors))];

  return (
    <li id={manualRowId(host.id)} className="py-1.5 max-xl:mb-3 max-xl:rounded-xl max-xl:border max-xl:border-line max-xl:p-3">
      <div className={`${ROW_GRID} items-end xl:items-center`}>
        <b className="col-span-full truncate xl:col-span-1">
          {host.name}
          {host.hint && <span className="ml-2 text-xs font-medium text-warn xl:ml-0 xl:block xl:text-[11px] xl:leading-tight">{host.hint}</span>}
        </b>
        <SelectCell {...cell} label="Status" field="status" options={STATUS_OPTIONS} empty="Pilih" />
        <SelectCell {...cell} label="Akun" field="account1" options={accountOptions(accounts, draft.account1)} empty="Pilih akun" />
        <InputCell {...cell} label="Jadwal" field="schedule" hint="6:10" />
        <InputCell {...result} label="Jam masuk" field="checkIn" hint="6:10" />
        <InputCell {...result} label="Durasi" field="duration1" hint="8:05" />
        <InputCell {...result} label="Koin" field="coins1" decimal />
        <InputCell {...result} label="Pelanggaran" field="violation1" hint="39,5%" />
        <InputCell {...result} label="USD" field="usd1" hint="13,67" decimal />
        <InputCell {...cell} label="Keterangan" field="note" maxLength={300} className="col-span-2 xl:col-span-1" />
        <button
          type="button"
          disabled={isAbsent}
          onClick={toggleSecond}
          className={`min-h-10 cursor-pointer text-left xl:min-h-8 text-[13px] font-semibold text-accent disabled:cursor-default disabled:text-muted xl:text-right ${isAbsent ? "max-xl:hidden" : ""}`}
        >
          {showSecond ? "Hapus akun 2" : "+ Akun 2"}
        </button>
      </div>
      {showSecond && (
        <div className={`${ROW_GRID} mt-2 items-end xl:items-center`}>
          <span className="col-span-full text-muted xl:col-span-2 xl:text-right">Akun 2</span>
          <SelectCell {...cell} label="Akun 2" field="account2" options={accountOptions(accounts, draft.account2)} empty="Pilih akun" />
          <InputCell {...cell} label="Durasi akun 2" field="duration2" hint="4:00" className="xl:col-start-6" />
          <InputCell {...cell} label="Koin akun 2" field="coins2" decimal />
          <InputCell {...cell} label="Pelanggaran akun 2" field="violation2" />
          <InputCell {...cell} label="USD akun 2" field="usd2" decimal />
        </div>
      )}
      {messages.length > 0 && <p className="mt-1.5 text-[13px] font-medium text-danger">{messages.join(", ")}</p>}
      {warnings.length > 0 && <p className="mt-1.5 text-[13px] font-medium text-warn">{warnings.join(". ")}. Cek lagi, tapi tetap bisa disimpan.</p>}
    </li>
  );
}
