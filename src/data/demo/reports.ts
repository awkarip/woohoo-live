/** Laporan host di mode contoh. */
import { todayInJakarta } from "@/domain/calendar";
import type { LiveReport, PhotoKind } from "@/domain/live-report";
import type { HostViewer } from "../host-viewer";
import type { ReportSource } from "../report-source";
import type { SaveResult } from "../source";
import { SAMPLE_PHOTO } from "./reports-seed";
import { demoAgencies, type DemoAgency } from "./seed";
import { lockedMonth, NOT_FOUND, READ_ONLY, agencyOf, isReadOnly } from "./store";

const ownAgency = (host: HostViewer): DemoAgency => {
  const agency = demoAgencies(todayInJakarta()).find((a) => a.id === host.agencyId);
  if (!agency) throw new Error("Agensi tidak ditemukan.");
  return agency;
};
const DUPLICATE: SaveResult = { ok: false, error: "Laporan untuk live ini sudah pernah dikirim." };
const photoKey = (id: string, kind: PhotoKind) => `${id}:${kind}`;
const newestFirst = (a: LiveReport, b: LiveReport) => b.date.localeCompare(a.date) || b.startMin - a.startMin;

export const demoReports: ReportSource = {
  async listHostAccounts(host) {
    const { accounts, sessions } = ownAgency(host);
    const last = sessions.filter((s) => s.hostId === host.hostId).toSorted((a, b) => a.date.localeCompare(b.date)).at(-1);
    return accounts.filter((a) => a.status !== "NONAKTIF").map(({ id, username }) => ({ id, username, isLast: id === last?.accounts[0]?.accountId }));
  },
  async listOwnReports(host, since) {
    return ownAgency(host).reports.items.filter((r) => r.hostId === host.hostId && r.date >= since).toSorted(newestFirst);
  },
  async submitReport(host, id, input, photos) {
    if (isReadOnly()) return READ_ONLY;
    const agency = ownAgency(host);
    const { items, photos: stored } = agency.reports;
    const locked = lockedMonth(agency, input.date);
    if (locked) return locked;
    if (!agency.accounts.some((a) => a.id === input.accountId && a.status !== "NONAKTIF")) return NOT_FOUND;
    const isSame = (r: LiveReport) => r.hostId === host.hostId && r.date === input.date && r.accountId === input.accountId && r.startMin === input.startMin;
    if (items.some((r) => r.id !== id && isSame(r))) return DUPLICATE;
    const newId = id ?? `${agency.id}-lr${items.length + 1}`;
    if (id) {
      const current = items.find((r) => r.id === id && r.hostId === host.hostId && r.status === "rejected");
      if (!current) return { ok: false, error: "Laporan ini tidak bisa diubah lagi." };
      Object.assign(current, input, { date: current.date, status: "pending", reviewNote: "" });
    } else {
      items.push({ ...input, id: newId, hostId: host.hostId, status: "pending", reviewNote: "", sessionId: null });
    }
    for (const kind of ["viewership", "rewards_top", "rewards_bottom"] as const) {
      const photo = photos[kind];
      if (photo) stored.set(photoKey(newId, kind), photo);
    }
    return { ok: true };
  },
  async listPendingReports(viewer) {
    return agencyOf(viewer).reports.items.filter((r) => r.status === "pending").toSorted((a, b) => newestFirst(b, a));
  },
  async listReports(viewer, from, to) {
    return agencyOf(viewer).reports.items.filter((r) => r.date >= from && r.date <= to);
  },
  async getReport(viewer, id) {
    return agencyOf(viewer).reports.items.find((r) => r.id === id) ?? null;
  },
  async getReportPhoto(viewer, id, kind) {
    const { items, photos } = agencyOf(viewer).reports;
    return items.some((r) => r.id === id) ? (photos.get(photoKey(id, kind)) ?? SAMPLE_PHOTO) : null;
  },
  async reviewReport(viewer, id, review) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const report = agency.reports.items.find((r) => r.id === id && r.status === "pending");
    if (!report) return { ok: false, error: "Laporan ini sudah diperiksa atau tidak ditemukan. Muat ulang halaman." };
    const locked = lockedMonth(agency, report.date);
    if (locked) return locked;
    if (review.result === "rejected") {
      Object.assign(report, { status: "rejected", reviewNote: review.note });
      return { ok: true };
    }
    if (review.session) {
      const current = agency.sessions.find((s) => s.hostId === report.hostId && s.date === report.date);
      if (current) Object.assign(current, review.session, { review: null });
      else {
        const number = agency.sessions.length + 1;
        agency.sessions.push({ ...review.session, id: `${agency.id}-s${number}`, code: `S${String(number).padStart(4, "0")}`, date: report.date, review: null });
      }
      report.sessionId = agency.sessions.find((s) => s.hostId === report.hostId && s.date === report.date)?.id ?? null;
    }
    report.status = "approved";
    return { ok: true };
  },
};
