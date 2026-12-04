const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Bangkok',
});

/** Shows a time in the sample data's time zone; leaves unparsable values as they are. */
export const formatTime = (value: Date | string): string => {
  const ms = typeof value === 'string' ? Date.parse(value) : value.getTime();

  return Number.isNaN(ms) ? String(value) : TIME_FORMAT.format(ms);
};
