export type MenuItem = Readonly<{ name: string; category: string }>;
export const MENU_DATA: readonly MenuItem[];
export const MENU_CATEGORIES: readonly string[];
export function filterMenu(categories?: readonly string[], names?: readonly string[]): MenuItem[];
export function drawMenu(pool: readonly MenuItem[], previousName?: string): MenuItem | null;
