// Public copy: the outline paths made from bank pieces are NOT in this repo (they come with the private asset repo).
// With an empty table the picker gives the icon field its lucide shapes only.
export const ICON_TRANSFORM = "matrix(1.3333333,0,0,-1.3333333,0,1040)";
export type BankIcon = { viewBox: string; source: string; paths: string[] };
export const BANK_ICONS: Record<string, BankIcon> = {};
