import { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { getGames, clearGames } from '../utils/api';
import { GlowButton } from './GlowButton';
import styles from './Settings.module.css';

export function Settings() {
  const { goToMenu, backendOnline } = useGame();
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (backendOnline) {
      getGames().then(data => {
        setGames(data || []);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [backendOnline]);

  const handleClear = async () => {
    if (!window.confirm('¿Eliminar todo el historial?')) return;
    await clearGames();
    setGames([]);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleString('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  };

  return (
    <div className={styles.screen}>
      <div className={styles.header}>
        <h2 className={styles.title}>⚙ Configuración</h2>
        <GlowButton size="small" variant="magenta" onClick={goToMenu}>
          Volver
        </GlowButton>
      </div>

      {!backendOnline && (
        <div className={styles.empty}>
          Backend offline — el historial no está disponible en modo sin conexión.
        </div>
      )}

      {backendOnline && loading && (
        <div className={styles.loading}>Cargando historial...</div>
      )}

      {backendOnline && !loading && (
        <>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Modo</th>
                <th>Jugador 1</th>
                <th>Jugador 2</th>
                <th>Ganador</th>
                <th>Resultado</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {games.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.empty}>Sin partidas registradas aún.</td>
                </tr>
              ) : (
                games.map((g, i) => (
                  <tr key={g.id}>
                    <td>{i + 1}</td>
                    <td>{g.mode === 'solo' ? '1P' : '2P'}</td>
                    <td>{g.player1_name} [{g.player1_symbol}]</td>
                    <td>{g.player2_name || 'CPU'} {g.player2_symbol ? `[${g.player2_symbol}]` : ''}</td>
                    <td className={g.result === 'win' ? styles.winCell : styles.drawCell}>
                      {g.winner_name || '—'}
                    </td>
                    <td className={g.result === 'win' ? styles.winCell : styles.drawCell}>
                      {g.result === 'win' ? 'Victoria' : 'Empate'}
                    </td>
                    <td>{g.created_at ? formatDate(g.created_at) : '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {games.length > 0 && (
            <div className={styles.actions}>
              <GlowButton size="small" variant="magenta" onClick={handleClear}>
                Limpiar Historial
              </GlowButton>
            </div>
          )}
        </>
      )}
    </div>
  );
}
