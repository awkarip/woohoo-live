import { randomUUID } from "node:crypto";
import { z } from "zod";
import { REPORT_PHOTOS, type LiveReport, type PhotoKind } from "@/domain/live-report";
import { createDataClient } from "@/lib/supabase/server";
import type { ReportSource } from "../report-source";
import { COUNT, fetchAll } from "./fetch-all";
import { toSessionPayload } from "./rows";
import { callSave } from "./save-row";

const BUCKET = "live-reports";
const COLUMNS =
  "id, host_id, report_date, account_id, start_min, duration_min, peak_viewers, diamonds, usd, reward_pct, new_followers, " +
  "violation, note, status, review_note, session_id";

const reportRow = z
  .object({
    id: z.string(),
    host_id: z.string(),
    report_date: z.string(),
    account_id: z.string(),
    start_min: z.number(),
    duration_min: z.number(),
    peak_viewers: z.number(),
    diamonds: z.number(),
    usd: z.number(),
    reward_pct: z.number(),
    new_followers: z.number(),
    violation: z.string(),
    note: z.string(),
    status: z.enum(["pending", "approved", "rejected"]),
    review_note: z.string(),
    session_id: z.string().nullable(),
  })
  .transform((row): LiveReport => ({
    id: row.id,
    hostId: row.host_id,
    date: row.report_date,
    accountId: row.account_id,
    startMin: row.start_min,
    durationMin: row.duration_min,
    peakViewers: row.peak_viewers,
    diamonds: row.diamonds,
    usd: row.usd,
    rewardPct: row.reward_pct,
    newFollowers: row.new_followers,
    violation: row.violation,
    note: row.note,
    status: row.status,
    reviewNote: row.review_note,
    sessionId: row.session_id,
  }));
const accountRow = z
  .object({ id: z.string(), username: z.string(), is_last: z.boolean() })
  .transform(({ id, username, is_last }) => ({ id, username, isLast: is_last }));

const isId = (id: string) => z.uuid().safeParse(id).success;
const photoColumn = (kind: PhotoKind) => `photo_${kind}`;

export const supabaseReports: ReportSource = {
  async listHostAccounts() {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("my_host_accounts");
    if (error) throw new Error(`Gagal membaca akun: ${error.message}`);
    return z.array(accountRow).parse(data);
  },

  async listOwnReports(host, since) {
    const supabase = await createDataClient();
    const data = await fetchAll("laporan", (from, to) =>
      supabase.from("live_reports").select(COLUMNS, COUNT).eq("agency_id", host.agencyId).eq("host_id", host.hostId)
        .gte("report_date", since).order("report_date", { ascending: false }).order("start_min", { ascending: false }).order("id").range(from, to),
    );
    return z.array(reportRow).parse(data);
  },

  async submitReport(host, id, input, photos) {
    const supabase = await createDataClient();
    const upload = async ({ kind }: { kind: PhotoKind }) => {
      const photo = photos[kind];
      if (!photo) return [photoColumn(kind), null] as const;
      // Nama baru setiap kali, jadi foto lama tidak tertimpa.
      const path = `${host.agencyId}/${host.hostId}/${randomUUID()}.jpg`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, photo, { contentType: "image/jpeg" });
      if (error) throw new Error(`Gagal mengunggah foto laporan: ${error.message}`);
      return [photoColumn(kind), path] as const;
    };
    const paths = Object.fromEntries(await Promise.all(REPORT_PHOTOS.map(upload)));
    const report = {
      report_date: input.date,
      account_id: input.accountId,
      start_min: input.startMin,
      duration_min: input.durationMin,
      peak_viewers: input.peakViewers,
      diamonds: input.diamonds,
      usd: input.usd,
      reward_pct: input.rewardPct,
      new_followers: input.newFollowers,
      violation: input.violation,
      note: input.note,
      ...paths,
    };
    return callSave(supabase, "submit_live_report", { p_id: id, p_report: report }, "Laporan untuk live ini sudah pernah dikirim.");
  },

  async listPendingReports(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("laporan", (from, to) =>
      supabase.from("live_reports").select(COLUMNS, COUNT).eq("agency_id", viewer.agencyId).eq("status", "pending")
        .order("report_date").order("start_min").order("id").range(from, to),
    );
    return z.array(reportRow).parse(data);
  },

  async listReports(viewer, from, to) {
    const supabase = await createDataClient();
    const data = await fetchAll("laporan", (first, last) =>
      supabase.from("live_reports").select(COLUMNS, COUNT).eq("agency_id", viewer.agencyId)
        .gte("report_date", from).lte("report_date", to).order("report_date").order("start_min").order("id").range(first, last),
    );
    return z.array(reportRow).parse(data);
  },

  async getReport(viewer, id) {
    if (!isId(id)) return null;
    const supabase = await createDataClient();
    const { data, error } = await supabase.from("live_reports").select(COLUMNS).eq("agency_id", viewer.agencyId).eq("id", id).maybeSingle();
    if (error) throw new Error(`Gagal membaca laporan: ${error.message}`);
    return data ? reportRow.parse(data) : null;
  },

  async getReportPhoto(viewer, id, kind) {
    if (!isId(id)) return null;
    const supabase = await createDataClient();
    const { data, error } = await supabase.from("live_reports").select(`path:${photoColumn(kind)}`).eq("agency_id", viewer.agencyId).eq("id", id).maybeSingle();
    if (error) throw new Error(`Gagal membaca foto laporan: ${error.message}`);
    const row = z.object({ path: z.string() }).nullable().parse(data);
    if (!row) return null;
    const file = await supabase.storage.from(BUCKET).download(row.path);
    if (file.error) throw new Error(`Gagal mengunduh foto laporan: ${file.error.message}`);
    return new Uint8Array(await file.data.arrayBuffer());
  },

  async reviewReport(_, id, review) {
    const isApproved = review.result === "approved";
    return callSave(await createDataClient(), "review_live_report", {
      p_id: id,
      p_result: review.result,
      p_note: isApproved ? "" : review.note,
      p_session_id: isApproved ? review.sessionId : null,
      p_session: isApproved && review.session ? toSessionPayload(review.session) : null,
      p_applied: isApproved ? review.applied : 0,
    });
  },
};
