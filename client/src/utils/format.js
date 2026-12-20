export const HOUR = 60 * 60 * 1000;

const ms = (d) => new Date(d).getTime();

export function remainingMs(expiresAt, nowMs = Date.now()) {
  return ms(expiresAt) - nowMs;
}

// "1h 25m left", "40m left", "2d 3h left", or "Expired".
export function timeLeft(expiresAt, nowMs = Date.now()) {
  const left = remainingMs(expiresAt, nowMs);
  if (left <= 0) return 'Expired';
  const mins = Math.floor(left / 60000);
  const h = Math.floor(mins / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h > 0) return `${h}h ${mins % 60}m left`;
  return `${Math.max(mins, 1)}m left`;
}

// Same rule as the server: available, and between 0 and 2 hours to expiry.
export function isUrgent(listing, nowMs = Date.now()) {
  if (listing.status !== 'available') return false;
  const left = remainingMs(listing.expiresAt, nowMs);
  return left > 0 && left <= 2 * HOUR;
}

// A listing still marked available after its expiry is effectively expired.
export function effectiveStatus(listing, nowMs = Date.now()) {
  if (listing.status === 'available' && remainingMs(listing.expiresAt, nowMs) <= 0) return 'expired';
  return listing.status;
}

export function formatDateTime(d) {
  return new Date(d).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const formatQuantity = (q) => `${q.amount} ${q.unit}`;

// Value for <input type="datetime-local"> in the user's local time zone.
export function toLocalInput(d) {
  const date = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Approximate area centres, [longitude, latitude]. Used when browser location is unavailable.
export const PUNE_AREAS = [
  { value: 'akurdi', label: 'Akurdi', coords: [73.7716, 18.6486] },
  { value: 'pimpri', label: 'Pimpri', coords: [73.8007, 18.6279] },
  { value: 'chinchwad', label: 'Chinchwad', coords: [73.7898, 18.6298] },
  { value: 'hinjewadi', label: 'Hinjewadi', coords: [73.738, 18.5912] },
  { value: 'baner', label: 'Baner', coords: [73.7868, 18.559] },
  { value: 'shivajinagar', label: 'Shivajinagar', coords: [73.8478, 18.5314] },
  { value: 'kothrud', label: 'Kothrud', coords: [73.8077, 18.5074] },
];