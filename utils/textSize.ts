/**
 * Text size for the whole app, picked by each shop owner.
 * Saved on this computer (config key `textSize`), so it is the same for
 * every shop opened here. Applied as a page zoom, so text, buttons, icons
 * and spacing all grow together and layouts keep their shape.
 * Printed bills are not touched: they print from their own window.
 */
export const TEXT_SIZES = [
  { key: 'normal', factor: 1 },
  { key: 'big', factor: 1.1 },
  { key: 'bigger', factor: 1.2 },
  { key: 'veryBig', factor: 1.3 },
] as const;

export type TextSizeKey = (typeof TEXT_SIZES)[number]['key'];

export const DEFAULT_TEXT_SIZE: TextSizeKey = 'normal';

export function getTextSizeFactor(key: unknown): number {
  return TEXT_SIZES.find((s) => s.key === key)?.factor ?? 1;
}

export function isTextSizeKey(key: unknown): key is TextSizeKey {
  return TEXT_SIZES.some((s) => s.key === key);
}
