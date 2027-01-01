import { SESSION_STATUSES } from "@/domain/types";
import { formatLabel } from "@/lib/format";

export const STATUS_OPTIONS = SESSION_STATUSES.map((value) => ({ value, label: formatLabel(value) }));
