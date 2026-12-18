function escapeCsvCell(value) {
  let str = value === undefined || value === null ? '' : String(value);
  // Prevent CSV formula injection in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const analyticsExportService = {
  toCsv({ headers = [], rows = [] }) {
    const headerLine = headers.map((h) => escapeCsvCell(h.label)).join(',');
    const bodyLines = rows.map((row) =>
      headers.map((h) => escapeCsvCell(row[h.key])).join(',')
    );
    return [headerLine, ...bodyLines].join('\r\n');
  },
};
