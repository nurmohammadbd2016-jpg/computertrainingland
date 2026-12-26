import * as XLSX from 'xlsx';

function sanitizeXlsxName(filename: string): string {
  const safe = filename
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, '_')
    .trim();
  return safe.toLowerCase().endsWith('.xlsx') ? safe : `${safe}.xlsx`;
}

export function exportRowsToXlsx(
  filename: string,
  sheetName: string,
  rows: Array<Record<string, unknown>>
): void {
  const safeSheet = sheetName.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Report';
  const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Info: 'No records' }]);
  // Auto-size columns reasonably
  if (rows.length > 0) {
    const keys = Object.keys(rows[0]);
    ws['!cols'] = keys.map((k) => {
      const maxLen = Math.max(
        k.length,
        ...rows.slice(0, 200).map((r) => String(r[k] ?? '').length)
      );
      return { wch: Math.min(44, Math.max(10, maxLen + 2)) };
    });
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, safeSheet);
  XLSX.writeFile(wb, sanitizeXlsxName(filename));
}
