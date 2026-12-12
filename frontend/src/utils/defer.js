export function deferTask(task, timeout = 900) {
  if (typeof window === 'undefined') return 0;
  if ('requestIdleCallback' in window) return window.requestIdleCallback(() => task(), { timeout });
  return window.setTimeout(() => task(), 60);
}

export function cancelDeferred(handle) {
  if (!handle || typeof window === 'undefined') return;
  if ('cancelIdleCallback' in window) window.cancelIdleCallback(handle);
  else window.clearTimeout(handle);
}
