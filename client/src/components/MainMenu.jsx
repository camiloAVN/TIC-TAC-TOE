import { useGame, SCREENS } from '../context/GameContext';
import { GlowButton } from './GlowButton';
import { ParticleBackground } from './ParticleBackground';
import styles from './MainMenu.module.css';

export function MainMenu() {
  const { startGame, backendOnline, setScreen, activeCompany } = useGame();

  return (
    <>
      <ParticleBackground />
      <div className={styles.screen}>
        <div className={styles.logoWrap}>
          <h1 className={styles.logo}>TRIQUI</h1>
          <p className={styles.subtitle}>Interfaz de Control — Sensor LiDAR v1.0</p>
        </div>

        <div className={styles.buttons}>
          <GlowButton size="large" onClick={() => startGame('solo')}>
            1 Jugador
          </GlowButton>
          <GlowButton size="large" variant="magenta" onClick={() => startGame('duo')}>
            2 Jugadores
          </GlowButton>
          <GlowButton size="normal" onClick={() => setScreen(SCREENS.SETTINGS)}>
            ⚙ Configuración
          </GlowButton>
        </div>

        <div className={styles.statusBar}>
          {activeCompany && (
            <div className={styles.companyActive}>
              <span className={styles.companyDot} />
              Evento: <strong>{activeCompany.name}</strong>
            </div>
          )}
          <div className={styles.backendStatus}>
            <span className={`${styles.dot} ${backendOnline ? styles.online : ''}`} />
            {backendOnline ? 'Base de datos conectada' : 'Modo offline'}
          </div>
        </div>
      </div>
    </>
  );
}
