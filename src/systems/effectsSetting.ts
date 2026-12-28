// Reduced effects: no screen flashes, shake, speed lines or impact frames, and half the particles.
// Kept on this device. Until the player chooses, it follows the system's "reduce motion" setting.

const KEY = 'zaikora.reducedEffects';
let current: boolean | null = null;

function initial(): boolean {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === '1' || saved === '0') return saved === '1';
  } catch {
    // storage blocked: the choice lasts for this visit
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export const reducedEffects = (): boolean => (current ??= initial());

export function setReducedEffects(on: boolean): void {
  current = on;
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // storage blocked
  }
}
