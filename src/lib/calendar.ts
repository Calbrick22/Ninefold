/**
 * Builds an iCalendar file with a daily repeating event + alert at `time` (HH:mm,
 * local "floating" time). Calendar apps fire these reliably even when Ninefold is
 * closed, which a server-less web app cannot do on its own.
 */
export function buildReminderIcs(time: string, appUrl: string, now = new Date()): string {
  const [hh, mm] = time.split(':').map(Number)
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ninefold//Nightly check-in//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:ninefold-nightly-checkin-${pad(hh)}${pad(mm)}@ninefold.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${date}T${pad(hh)}${pad(mm)}00`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:Ninefold check-in',
    `DESCRIPTION:${escape(`Tick off today's habits. Open Ninefold: ${appUrl}`)}`,
    `URL:${appUrl}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for your Ninefold check-in',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
