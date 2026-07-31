export interface PuzzleCell {
  col: string;
  row: string;
}

/**
 * Mosaico 12×4 — todas las categorías del catálogo.
 * Fila superior: 3 piezas grandes · inferior: 6 medianas.
 */
export const PUZZLE_MOSAIC: Record<string, PuzzleCell> = {
  portatiles: { col: "1 / 5", row: "1 / 3" },
  tablets: { col: "5 / 9", row: "1 / 3" },
  reacondicionados: { col: "9 / 13", row: "1 / 3" },
  monitores: { col: "1 / 3", row: "3 / 5" },
  componentes: { col: "3 / 5", row: "3 / 5" },
  webcams: { col: "5 / 7", row: "3 / 5" },
  audio: { col: "7 / 9", row: "3 / 5" },
  mouses: { col: "9 / 11", row: "3 / 5" },
  impresion: { col: "11 / 13", row: "3 / 5" },
};

/** Móvil — 12×4 con scroll horizontal */
export const PUZZLE_MOSAIC_MOBILE: Record<string, PuzzleCell> = {
  portatiles: { col: "1 / 5", row: "1 / 3" },
  tablets: { col: "5 / 9", row: "1 / 3" },
  reacondicionados: { col: "9 / 13", row: "1 / 3" },
  monitores: { col: "1 / 3", row: "3 / 5" },
  componentes: { col: "3 / 5", row: "3 / 5" },
  webcams: { col: "5 / 7", row: "3 / 5" },
  audio: { col: "7 / 9", row: "3 / 5" },
  mouses: { col: "9 / 11", row: "3 / 5" },
  impresion: { col: "11 / 13", row: "3 / 5" },
};

export function puzzleStyle(cell: PuzzleCell): { gridColumn: string; gridRow: string } {
  return { gridColumn: cell.col, gridRow: cell.row };
}
