import { useReducer } from "react";
import {
  ATTENDANCE_FIELDS,
  SECOND_ACCOUNT_FIELDS,
  type DraftErrors,
  type DraftField,
  type SessionDraft,
} from "@/domain/session-draft";

export interface PendingHost {
  id: string;
  name: string;
  scheduleMin: number | null;
  /** Menurut Absensi libur atau tidak masuk. */
  isAbsent: boolean;
  /** Ditampilkan di samping nama. */
  hint: string | null;
  /** Dari Absensi dan sesi terakhir. */
  initial: SessionDraft;
}

interface State {
  /** Hanya host yang sudah disentuh. Yang lain memakai `initial`. */
  drafts: Record<string, SessionDraft>;
  errors: Record<string, DraftErrors>;
}

type Action =
  | { type: "edit"; host: PendingHost; field: DraftField; value: string }
  | { type: "removeSecond"; host: PendingHost }
  | { type: "markPresent"; hosts: PendingHost[] }
  | { type: "reject"; errors: Record<string, DraftErrors> }
  | { type: "saved" };

const EMPTY: State = { drafts: {}, errors: {} };

function without(errors: DraftErrors | undefined, fields: readonly DraftField[]): DraftErrors {
  return Object.fromEntries(Object.entries(errors ?? {}).filter(([key]) => !fields.some((field) => field === key)));
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "edit": {
      const { host, field, value } = action;
      const draft = { ...(state.drafts[host.id] ?? host.initial), [field]: value };
      // Mengisi hasil live berarti host hadir. Tanpa ini barisnya diam-diam tidak ikut disimpan.
      const cleared: DraftField[] = [field];
      if (!draft.status && value.trim() && ATTENDANCE_FIELDS.includes(field)) {
        draft.status = "HADIR";
        cleared.push("status");
      }
      return {
        drafts: { ...state.drafts, [host.id]: draft },
        // Ganti status mengubah kolom mana yang wajib, jadi semua pesannya dihapus.
        errors: { ...state.errors, [host.id]: field === "status" ? {} : without(state.errors[host.id], cleared) },
      };
    }
    case "removeSecond": {
      const { host } = action;
      const draft = { ...(state.drafts[host.id] ?? host.initial) };
      for (const field of SECOND_ACCOUNT_FIELDS) draft[field] = "";
      return {
        drafts: { ...state.drafts, [host.id]: draft },
        errors: { ...state.errors, [host.id]: without(state.errors[host.id], SECOND_ACCOUNT_FIELDS) },
      };
    }
    case "markPresent": {
      const drafts = { ...state.drafts };
      for (const host of action.hosts) {
        const draft = drafts[host.id] ?? host.initial;
        if (!draft.status) drafts[host.id] = { ...draft, status: "HADIR" };
      }
      return { ...state, drafts };
    }
    case "reject":
      return { ...state, errors: action.errors };
    case "saved":
      return EMPTY;
  }
}

/** Isian semua host yang belum tercatat. Host tanpa status tidak ikut disimpan. */
export function useSessionDrafts(hosts: PendingHost[]) {
  const [state, dispatch] = useReducer(reducer, EMPTY);
  const draftOf = (host: PendingHost): SessionDraft => state.drafts[host.id] ?? host.initial;
  return { draftOf, errors: state.errors, filled: hosts.filter((host) => draftOf(host).status), isTouched: hosts.some((host) => host.id in state.drafts), dispatch };
}

export type DraftDispatch = ReturnType<typeof useSessionDrafts>["dispatch"];
