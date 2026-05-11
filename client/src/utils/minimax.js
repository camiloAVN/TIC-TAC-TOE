import { checkWinner, isDraw } from './checkWinner';

/**
 * Algoritmo Minimax — CPU invencible.
 * @param {Array} board - Estado del tablero
 * @param {string} cpuSymbol - Símbolo de la CPU
 * @param {string} humanSymbol - Símbolo del humano
 * @returns {number} - Índice de la mejor jugada para la CPU
 */
export function getBestMove(board, cpuSymbol, humanSymbol) {
  let bestScore = -Infinity;
  let bestMove = -1;

  for (let i = 0; i < 9; i++) {
    if (board[i] === null) {
      board[i] = cpuSymbol;
      const score = minimax(board, 0, false, cpuSymbol, humanSymbol);
      board[i] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
  }

  return bestMove;
}

function minimax(board, depth, isMaximizing, cpuSymbol, humanSymbol) {
  const result = checkWinner(board);

  if (result) {
    return result.winner === cpuSymbol ? 10 - depth : depth - 10;
  }
  if (isDraw(board)) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = cpuSymbol;
        best = Math.max(best, minimax(board, depth + 1, false, cpuSymbol, humanSymbol));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanSymbol;
        best = Math.min(best, minimax(board, depth + 1, true, cpuSymbol, humanSymbol));
        board[i] = null;
      }
    }
    return best;
  }
}
