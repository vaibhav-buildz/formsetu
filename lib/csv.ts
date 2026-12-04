export function csvCell(value: unknown): string {
  const text = value == null ? "" : String(value)
  // Spreadsheet programs can evaluate formulas even inside quoted CSV fields.
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text) ? "'" + text : text
  return `"${safe.replace(/"/g, '""')}"`
}
