// Combinaciones ganadoras del tablero 3x3
const WINNING_COMBOS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // filas
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columnas
  [0, 4, 8], [2, 4, 6],             // diagonales
];

/**
 * Verifica si hay un ganador en el tablero actual.
 * @param {Array<string|null>} board - Array de 9 celdas ('X', 'O', o null)
 * @returns {{ winner: string, combo: number[] } | null}
 */
export function checkWinner(board) {
  for (const combo of WINNING_COMBOS) {
    const [a, b, c] = combo;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], combo };
    }
  }
  return null;
}

export function isDraw(board) {
  return board.every(cell => cell !== null);
}

export { WINNING_COMBOS };
