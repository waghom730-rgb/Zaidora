/** The old numeric codes Phaser reads, for the keys that menus use. */
const KEY_CODES: Record<string, number> = {
  ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27, Tab: 9, Digit0: 48, Digit1: 49, Digit2: 50, Digit3: 51, Digit9: 57,
};
const codeOf = (code: string): number => KEY_CODES[code] ?? code.charCodeAt(3); // KeyQ → Q

/** Presses a key on the player's behalf, so a controller or an on-screen button can work any menu. */
export function pressKey(code: string): void {
  for (const type of ['keydown', 'keyup']) {
    const e = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { value: codeOf(code) });
    window.dispatchEvent(e);
  }
}
