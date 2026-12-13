export interface PuzzleCell {
  col: string;
  row: string;
}

/**
 * Desktop / tablet ancha. mosaico 12×4 a altura completa.
 * Dos héroes (volumen) · cuatro medias · seis compactas.
 */
export const PUZZLE_MOSAIC: Record<string, PuzzleCell> = {
  portatiles: { col: "1 / 7", row: "1 / 3" },
  componentes: { col: "7 / 13", row: "1 / 3" },
  accesorios: { col: "1 / 4", row: "3 / 4" },
  monitores: { col: "4 / 7", row: "3 / 4" },
  teclados: { col: "7 / 10", row: "3 / 4" },
  audio: { col: "10 / 13", row: "3 / 4" },
  mouses: { col: "1 / 3", row: "4 / 5" },
  tablets: { col: "3 / 5", row: "4 / 5" },
  webcams: { col: "5 / 7", row: "4 / 5" },
  impresion: { col: "7 / 9", row: "4 / 5" },
  energia: { col: "9 / 11", row: "4 / 5" },
  redes: { col: "11 / 13", row: "4 / 5" },
};

/**
 * Mobile-first. 6×6 llenando el viewport (sin scroll horizontal).
 * Dos héroes · dos medias · seis compactas · dos medias de cierre.
 */
export const PUZZLE_MOSAIC_MOBILE: Record<string, PuzzleCell> = {
  portatiles: { col: "1 / 4", row: "1 / 3" },
  componentes: { col: "4 / 7", row: "1 / 3" },
  accesorios: { col: "1 / 4", row: "3 / 4" },
  monitores: { col: "4 / 7", row: "3 / 4" },
  teclados: { col: "1 / 3", row: "4 / 5" },
  audio: { col: "3 / 5", row: "4 / 5" },
  mouses: { col: "5 / 7", row: "4 / 5" },
  tablets: { col: "1 / 3", row: "5 / 6" },
  webcams: { col: "3 / 5", row: "5 / 6" },
  impresion: { col: "5 / 7", row: "5 / 6" },
  energia: { col: "1 / 4", row: "6 / 7" },
  redes: { col: "4 / 7", row: "6 / 7" },
};

/**
 * Tablet. 8×5, sin overflow horizontal.
 * Dos héroes · cuatro medias · cuatro compactas · dos anchos abajo.
 */
export const PUZZLE_MOSAIC_TABLET: Record<string, PuzzleCell> = {
  portatiles: { col: "1 / 5", row: "1 / 3" },
  componentes: { col: "5 / 9", row: "1 / 3" },
  accesorios: { col: "1 / 3", row: "3 / 4" },
  monitores: { col: "3 / 5", row: "3 / 4" },
  teclados: { col: "5 / 7", row: "3 / 4" },
  audio: { col: "7 / 9", row: "3 / 4" },
  mouses: { col: "1 / 3", row: "4 / 5" },
  tablets: { col: "3 / 5", row: "4 / 5" },
  webcams: { col: "5 / 7", row: "4 / 5" },
  impresion: { col: "7 / 9", row: "4 / 5" },
  energia: { col: "1 / 5", row: "5 / 6" },
  redes: { col: "5 / 9", row: "5 / 6" },
};

export const MOSAIC_FEATURED = new Set(["portatiles", "componentes"]);

export function puzzleStyle(cell: PuzzleCell): {
  gridColumn: string;
  gridRow: string;
} {
  return { gridColumn: cell.col, gridRow: cell.row };
}
