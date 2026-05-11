import styles from './GameStatus.module.css';

export function GameStatus({ currentPlayer, currentSymbol, isCPUTurn }) {
  const colorClass = currentSymbol === 'X' ? styles.cyan : styles.magenta;

  return (
    <div className={styles.status}>
      <div className={styles.turnLabel}>Turno de</div>
      <div className={`${styles.playerName} ${colorClass}`}>
        {currentPlayer.name} [{currentSymbol}]
      </div>
      {isCPUTurn && (
        <div className={styles.thinking}>
          Calculando jugada{' '}
          <span className={styles.dots}>
            <span>.</span><span>.</span><span>.</span>
          </span>
        </div>
      )}
    </div>
  );
}
