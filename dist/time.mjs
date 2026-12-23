export function time(value) {
  const seconds = Math.floor(value || 0);
  return [Math.floor(seconds / 60),seconds % 60].map(n => String(n).padStart(2,'0')).join(':');
}
