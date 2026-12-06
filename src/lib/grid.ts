/**
 * Slot positions 0–7 run clockwise around the centre of a 3×3 block, starting top-left:
 *   0 1 2
 *   7 · 3
 *   6 5 4
 * CELL_OF_POSITION maps a slot to its cell index (row-major, 0–8, centre = 4).
 */
export const CELL_OF_POSITION = [0, 1, 2, 5, 8, 7, 6, 3] as const

export const POSITION_OF_CELL: (number | null)[] = Array.from({ length: 9 }, (_, cell) => {
  const p = CELL_OF_POSITION.indexOf(cell as (typeof CELL_OF_POSITION)[number])
  return p === -1 ? null : p
})

export const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7] as const
