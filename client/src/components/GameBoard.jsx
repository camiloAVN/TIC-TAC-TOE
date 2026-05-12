import { useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { useGameLogic } from '../hooks/useGameLogic';
import { useWebSocket } from '../hooks/useWebSocket';
import { updateGame } from '../utils/api';
import { Cell } from './Cell';
import { GameStatus } from './GameStatus';
import { GlowButton } from './GlowButton';
import styles from './GameBoard.module.css';

// Coordenadas de las líneas ganadoras en el SVG 100x100
const WIN_LINES = {
  '0,1,2': { x1: 17, y1: 17, x2: 83, y2: 17 },
  '3,4,5': { x1: 17, y1: 50, x2: 83, y2: 50 },
  '6,7,8': { x1: 17, y1: 83, x2: 83, y2: 83 },
  '0,3,6': { x1: 17, y1: 17, x2: 17, y2: 83 },
  '1,4,7': { x1: 50, y1: 17, x2: 50, y2: 83 },
  '2,5,8': { x1: 83, y1: 17, x2: 83, y2: 83 },
  '0,4,8': { x1: 17, y1: 17, x2: 83, y2: 83 },
  '2,4,6': { x1: 83, y1: 17, x2: 17, y2: 83 },
};

export function GameBoard() {
  const { player1, player2, gameMode, goToVictory, goToMenu, backendOnline, currentGameId } = useGame();

  const handleGameEnd = async ({ winner, result, moves, duration }) => {
    if (backendOnline && currentGameId) {
      await updateGame(currentGameId, {
        winner_id: winner?.id || null,
        result,
        moves,
      });
    }
    // Breve pausa para que se vea la animación de la línea ganadora
    setTimeout(() => {
      goToVictory({ winner, result, duration });
    }, 1200);
  };

  const {
    board,
    currentPlayer,
    currentSymbol,
    gameResult,
    handleMove,
    isCPUTurn,
  } = useGameLogic({ player1, player2, mode: gameMode, onGameEnd: handleGameEnd });

  const { connected, bgReady, bgProgress } = useWebSocket((cellIndex) => {
    if (!gameResult && !isCPUTurn) {
      handleMove(cellIndex);
    }
  });

  const isDisabled = !!gameResult || isCPUTurn;
  const winCombo = gameResult && gameResult !== 'draw' ? gameResult.combo : null;
  const winnerSymbol = winCombo ? board[winCombo[0]] : null;
  const winLineKey = winCombo ? winCombo.join(',') : null;
  const winLineCoords = winLineKey ? WIN_LINES[winLineKey] : null;

  return (
    <div className={styles.screen}>
      <div className={styles.topBar}>
        <GameStatus
          currentPlayer={currentPlayer}
          currentSymbol={currentSymbol}
          isCPUTurn={isCPUTurn}
        />
        <GlowButton size="small" variant="magenta" onClick={goToMenu}>
          Menú
        </GlowButton>
      </div>

      <div className={styles.boardWrap}>
        <div className={styles.board}>
          {/* Líneas del tablero en SVG */}
          <svg className={styles.gridSvg} viewBox="0 0 100 100" preserveAspectRatio="none">
            <line className={styles.gridLine} x1="33.3" y1="3" x2="33.3" y2="97" />
            <line className={styles.gridLine} x1="66.6" y1="3" x2="66.6" y2="97" />
            <line className={styles.gridLine} x1="3" y1="33.3" x2="97" y2="33.3" />
            <line className={styles.gridLine} x1="3" y1="66.6" x2="97" y2="66.6" />
          </svg>

          {/* Línea ganadora */}
          {winLineCoords && (
            <svg className={styles.winOverlay} viewBox="0 0 100 100" preserveAspectRatio="none">
              <line
                className={`${styles.winLine} ${winnerSymbol === 'O' ? styles.oWin : ''}`}
                x1={winLineCoords.x1}
                y1={winLineCoords.y1}
                x2={winLineCoords.x2}
                y2={winLineCoords.y2}
              />
            </svg>
          )}

          {board.map((value, index) => (
            <Cell
              key={index}
              value={value}
              onClick={() => handleMove(index)}
              isWinning={winCombo?.includes(index)}
              disabled={isDisabled}
              hoverSymbol={!value && !isDisabled ? currentSymbol : null}
            />
          ))}
        </div>
      </div>

      {/* Indicador WebSocket */}
      <div className={styles.wsIndicator}>
        <span className={`${styles.wsDot} ${connected ? styles.connected : ''}`} />
        {!connected && 'LiDAR desconectado'}
        {connected && bgReady  && 'LiDAR listo'}
        {connected && !bgReady && `LiDAR calibrando… ${bgProgress}%`}
      </div>
    </div>
  );
}
