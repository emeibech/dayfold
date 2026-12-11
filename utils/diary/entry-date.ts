/**
 * Returns the calendar date in the runtime's local time zone. Defaults to the
 * current time. For valid dates with local years 0000–9999, the format is `YYYY-MM-DD`.
 */
export function localEntryDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns true only for a valid `YYYY-MM-DD` date on or before `today`.
 * Year `0000` is not allowed. `today` defaults to the current local date;
 * an explicit cutoff must be a valid date in the same format and is not checked.
 */
export function isWritableEntryDate(entryDate: string, today = localEntryDate()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate) || entryDate.startsWith('0000')) {
    return false;
  }

  const date = new Date(`${entryDate}T00:00:00Z`);
  // Reject impossible dates that JavaScript normalizes into a different day.
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === entryDate &&
    entryDate <= today
  );
}

/**
 * Formats a valid `YYYY-MM-DD` date in the runtime's default locale.
 * Overrides `options.timeZone` with UTC so the label stays on the stored day.
 * Does not validate the input; throws `RangeError` if it parses to an invalid Date.
 */
export function formatEntryDate(entryDate: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(
    new Date(`${entryDate}T00:00:00Z`),
  );
}
