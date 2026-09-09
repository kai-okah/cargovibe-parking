/** Turns the API's ISO timestamps into something an operator can read. */

const HOUR_IN_MS = 60 * 60 * 1000;

export function formatDateTime(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** How long the truck is asking to stay, which is the number an operator judges. */
export function formatDuration(fromIso: string, untilIso: string): string {
  const from = new Date(fromIso).getTime();
  const until = new Date(untilIso).getTime();

  if (Number.isNaN(from) || Number.isNaN(until) || until <= from) {
    return '';
  }

  const hours = Math.round((until - from) / HOUR_IN_MS);

  if (hours < 24) {
    return `${hours} h`;
  }

  const days = Math.floor(hours / 24);
  const remainder = hours % 24;

  return remainder === 0 ? `${days} d` : `${days} d ${remainder} h`;
}
