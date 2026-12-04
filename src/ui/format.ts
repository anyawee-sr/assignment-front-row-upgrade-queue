const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Bangkok',
});

const MS_PER_MINUTE = 60_000;

/** Shows a time in the sample data's time zone; leaves unparsable values as they are. */
export const formatTime = (value: Date | string): string => {
  const ms = typeof value === 'string' ? Date.parse(value) : value.getTime();

  return Number.isNaN(ms) ? String(value) : TIME_FORMAT.format(ms);
};

/** Whole minutes as "1 h 5 min", "45 min" or "2 h". */
export const formatDuration = (ms: number): string => {
  const totalMinutes = Math.floor(ms / MS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }

  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
};
