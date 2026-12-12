import { onBeforeUnmount, onMounted, ref } from 'vue';
import { canRunBackgroundWork } from './activityManager.js';

const sharedNow = ref(Date.now());
let subscribers = 0;
let timerId = null;
let visibilityBound = false;

function tick() {
  if (canRunBackgroundWork()) {
    sharedNow.value = Date.now();
  }
}

function handleVisibility() {
  if (document.visibilityState === 'visible') {
    sharedNow.value = Date.now();
  }
}

function startClock() {
  if (!timerId) {
    sharedNow.value = Date.now();
    timerId = window.setInterval(tick, 1000);
  }
  if (!visibilityBound && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
    visibilityBound = true;
  }
}

function stopClock() {
  if (timerId) {
    window.clearInterval(timerId);
    timerId = null;
  }
  if (visibilityBound && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibility);
    visibilityBound = false;
  }
}

export function useSharedClock() {
  onMounted(() => {
    subscribers += 1;
    startClock();
  });
  onBeforeUnmount(() => {
    subscribers = Math.max(0, subscribers - 1);
    if (subscribers === 0) stopClock();
  });
  return sharedNow;
}

export function formatCountdown(target, currentMs = Date.now(), doneText = '00:00:00') {
  if (!target) return doneText;
  const targetMs = new Date(target).getTime();
  if (!Number.isFinite(targetMs)) return doneText;
  const seconds = Math.max(0, Math.floor((targetMs - currentMs) / 1000));
  if (seconds === 0 && doneText !== '00:00:00') return doneText;
  const hours = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${secs}`;
}
