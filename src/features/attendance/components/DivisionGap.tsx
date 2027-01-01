/** Blok kosong di antara dua divisi. Gelap hanya di tabel berkotak seperti Jadwal. */
export function DivisionGap({ columns, isDark }: { columns: number; isDark?: boolean }) {
  return (
    <tr aria-hidden className={`h-3 ${isDark ? "bg-band" : "bg-fill"}`}>
      <td colSpan={columns} />
    </tr>
  );
}
