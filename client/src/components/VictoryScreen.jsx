import { useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { GlowButton } from './GlowButton';
import styles from './VictoryScreen.module.css';

const COLORS = ['#00f0ff', '#ff00aa', '#00ff88', '#ffffff', '#ffee00'];

function useConfetti(active) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!active || !containerRef.current) return;

    const container = containerRef.current;
    const particles = [];

    for (let i = 0; i < 80; i++) {
      const el = document.createElement('div');
      el.className = styles.particle;
      el.style.left = `${Math.random() * 100}vw`;
      el.style.top = `-${Math.random() * 20}px`;
      el.style.background = COLORS[Math.floor(Math.random() * COLORS.length)];
      el.style.animationDuration = `${2 + Math.random() * 3}s`;
      el.style.animationDelay = `${Math.random() * 1.5}s`;
      el.style.width = `${4 + Math.random() * 6}px`;
      el.style.height = `${4 + Math.random() * 6}px`;
      container.appendChild(el);
      particles.push(el);
    }

    return () => { particles.forEach(p => p.remove()); };
  }, [active]);

  return containerRef;
}

export function VictoryScreen() {
  const { gameResult, goToRegistration, goToMenu } = useGame();
  const { winner, result, duration, moves } = gameResult || {};
  const isWin = result === 'win';
  const confettiRef = useConfetti(isWin);

  const minutes = Math.floor((duration || 0) / 60000);
  const seconds = Math.floor(((duration || 0) % 60000) / 1000);
  const durationStr = `${minutes}:${String(seconds).padStart(2, '0')}`;
  const totalMoves = moves?.length || 0;

  return (
    <>
      <div ref={confettiRef} style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 50 }} />
      <div className={styles.screen}>
        {isWin ? (
          <>
            <div className={styles.label}>Ganador de la partida</div>
            <div className={styles.winner}>{winner?.name}</div>
            <div className={styles.victoryBadge}>¡ Ganador ! [{winner?.symbol}]</div>
          </>
        ) : (
          <>
            <div className={styles.label}>La partida terminó en</div>
            <div className={styles.draw}>EMPATE</div>
          </>
        )}

        <div className={styles.stats}>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{totalMoves}</span>
            <span>turnos</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statValue}>{durationStr}</span>
            <span>duración</span>
          </div>
        </div>

        <div className={styles.buttons}>
          <GlowButton size="large" onClick={goToRegistration}>
            Jugar de Nuevo
          </GlowButton>
          <GlowButton size="large" variant="magenta" onClick={goToMenu}>
            Menú Principal
          </GlowButton>
        </div>
      </div>
    </>
  );
}
