import { useCallback } from 'react';
import { getBestMove } from '../utils/minimax';

/**
 * Hook para la lógica de la CPU con Minimax.
 * Simula un tiempo de "pensamiento" antes de jugar.
 */
export function useCPU() {
  const getCPUMove = useCallback((board, cpuSymbol, humanSymbol, onMove) => {
    const delay = 600 + Math.random() * 400; // 600-1000ms de "pensamiento"
    const timer = setTimeout(() => {
      const moveIndex = getBestMove([...board], cpuSymbol, humanSymbol);
      if (moveIndex !== -1) {
        onMove(moveIndex);
      }
    }, delay);
    return timer;
  }, []);

  return { getCPUMove };
}
