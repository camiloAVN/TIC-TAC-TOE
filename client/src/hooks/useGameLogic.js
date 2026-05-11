import { useState, useCallback, useEffect, useRef } from 'react';
import { checkWinner, isDraw } from '../utils/checkWinner';
import { useCPU } from './useCPU';

const EMPTY_BOARD = Array(9).fill(null);

/**
 * Hook principal del juego: maneja turnos, victoria, empate y tiempo.
 */
export function useGameLogic({ player1, player2, mode, onGameEnd }) {
  const [board, setBoard] = useState([...EMPTY_BOARD]);
  const [currentSymbol, setCurrentSymbol] = useState(player1.symbol);
  const [gameResult, setGameResult] = useState(null); // { winner, combo } | 'draw' | null
  const [moves, setMoves] = useState([]);
  const [startTime] = useState(Date.now());
  const cpuTimer = useRef(null);

  const { getCPUMove } = useCPU();

  const currentPlayer = currentSymbol === player1.symbol ? player1 : player2;
  const isCPUTurn = mode === 'solo' && currentPlayer.isCPU;

  const handleMove = useCallback((cellIndex) => {
    setBoard(prev => {
      if (prev[cellIndex] !== null || gameResult) return prev;

      const newBoard = [...prev];
      newBoard[cellIndex] = currentSymbol;

      const winner = checkWinner(newBoard);
      const newMoves = [...moves, { cell: cellIndex, symbol: currentSymbol }];
      setMoves(newMoves);

      if (winner) {
        const winnerPlayer = winner.winner === player1.symbol ? player1 : player2;
        setGameResult({ winner: winnerPlayer, combo: winner.combo });
        onGameEnd?.({ winner: winnerPlayer, result: 'win', moves: newMoves, duration: Date.now() - startTime });
        return newBoard;
      }

      if (isDraw(newBoard)) {
        setGameResult('draw');
        onGameEnd?.({ winner: null, result: 'draw', moves: newMoves, duration: Date.now() - startTime });
        return newBoard;
      }

      setCurrentSymbol(prev => prev === player1.symbol ? player2.symbol : player1.symbol);
      return newBoard;
    });
  }, [currentSymbol, gameResult, moves, player1, player2, onGameEnd, startTime]);

  // Turno de la CPU
  useEffect(() => {
    if (isCPUTurn && !gameResult) {
      cpuTimer.current = getCPUMove(board, player2.symbol, player1.symbol, handleMove);
    }
    return () => { if (cpuTimer.current) clearTimeout(cpuTimer.current); };
  }, [isCPUTurn, gameResult, board, player1.symbol, player2.symbol, getCPUMove, handleMove]);

  const resetGame = useCallback(() => {
    if (cpuTimer.current) clearTimeout(cpuTimer.current);
    setBoard([...EMPTY_BOARD]);
    setCurrentSymbol(player1.symbol);
    setGameResult(null);
    setMoves([]);
  }, [player1.symbol]);

  return {
    board,
    currentPlayer,
    currentSymbol,
    gameResult,
    moves,
    handleMove,
    resetGame,
    isCPUTurn,
  };
}
