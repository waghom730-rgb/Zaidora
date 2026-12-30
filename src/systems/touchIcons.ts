// The signs on the on-screen buttons. They are letters of our own small font (src/assets/zaikora-icons.woff2, drawn by
// tools/art/touch-icons.py, same order), so a help text can show the very sign that is on the button.
const NAMES = ['punch', 'kick', 'heavy', 'heavyKick', 'block', 'dash', 'throw', 'special', 'ultimate', 'bash', 'swap', 'lock', 'RISE', 'IRON', 'HEAL', 'WAVE', 'MOON', 'FLOW', 'LOTUS', 'SHIFT', 'DISC', 'TRACE'] as const;
export type IconName = (typeof NAMES)[number];

export const ICON_FONT = 'Zaikora Icons';
export const ICON = Object.fromEntries(NAMES.map((n, i) => [n, String.fromCharCode(0xe900 + i)])) as Record<IconName, string>;
/** The sign of an ability, by its short name. */
export const abilityIcon = (short: string): string | null => (NAMES.includes(short as IconName) ? ICON[short as IconName] : null);

/** Text drawn on a canvas doesn't wait for a font, so the game waits for this one, but never for long. */
export async function iconsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.race([document.fonts.load(`20px "${ICON_FONT}"`, ICON.punch).catch(() => []), new Promise((r) => setTimeout(r, 2000))]);
}
