export interface PuzzleCell {
  col: string;
  row: string;
}

/**
 * Mosaico cuadriculado equilibrado — 12×4.
 * Fila superior: 3 piezas grandes iguales · inferior: 4 piezas medianas iguales.
 */
export const PUZZLE_MOSAIC: Record<string, PuzzleCell> = {
  portatiles: { col: "1 / 5", row: "1 / 3" },
  monitores: { col: "5 / 9", row: "1 / 3" },
  componentes: { col: "9 / 13", row: "1 / 3" },
  webcams: { col: "1 / 4", row: "3 / 5" },
  audio: { col: "4 / 7", row: "3 / 5" },
  mouses: { col: "7 / 10", row: "3 / 5" },
  impresion: { col: "10 / 13", row: "3 / 5" },
};

/** Móvil — 9×4, mismas proporciones con scroll horizontal suave */
export const PUZZLE_MOSAIC_MOBILE: Record<string, PuzzleCell> = {
  portatiles: { col: "1 / 4", row: "1 / 3" },
  monitores: { col: "4 / 7", row: "1 / 3" },
  componentes: { col: "7 / 10", row: "1 / 3" },
  webcams: { col: "1 / 3", row: "3 / 5" },
  audio: { col: "3 / 6", row: "3 / 5" },
  mouses: { col: "6 / 8", row: "3 / 5" },
  impresion: { col: "8 / 10", row: "3 / 5" },
};

export function puzzleStyle(cell: PuzzleCell): { gridColumn: string; gridRow: string } {
  return { gridColumn: cell.col, gridRow: cell.row };
}
