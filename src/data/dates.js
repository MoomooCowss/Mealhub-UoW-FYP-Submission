// Small helpers for working with dates.

function pad(number) {
  return String(number).padStart(2, '0')
}

// Turns a Date into "2026-10-08" (the format used by <input type="date">)
export function toDateText(date) {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

// Turns a Date into "2026-10-08T17:30" (the format used by <input type="datetime-local">)
export function toDateTimeText(date) {
  return toDateText(date) + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

// Shows a date-time like "8 Oct 2026, 5:30 pm"
export function formatDateTime(text) {
  return new Date(text).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

// Shows the time of a date-time like "5:30 pm"
export function formatTime(text) {
  return new Date(text).toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' })
}

// Shows a pickup-by time as "6:00 pm" when it is today, otherwise with the day too, like "9 Oct, 6:00 pm"
export function formatPickupTime(text) {
  const date = new Date(text)
  if (toDateText(date) === toDateText(new Date())) {
    return formatTime(text)
  }
  return date.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }) + ', ' + formatTime(text)
}

// Shows a date like "8 Oct 2026"
export function formatDate(text) {
  return new Date(text + 'T00:00').toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Shows the day of a date-time like "8 Oct 2026", without the time
export function formatDay(text) {
  return new Date(text).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Shows a day like "Wed 12 Nov", for the van run sheet
export function formatRunDay(text) {
  const date = new Date(text)
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' })
  const month = date.toLocaleDateString('en-US', { month: 'short' })
  return weekday + ' ' + date.getDate() + ' ' + month
}
