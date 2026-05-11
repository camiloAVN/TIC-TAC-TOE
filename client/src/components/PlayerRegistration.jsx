import { useState } from 'react';
import { useGame } from '../context/GameContext';
import { registerPlayer, createGame } from '../utils/api';
import { GlowButton } from './GlowButton';
import { NeonInput } from './NeonInput';
import styles from './PlayerRegistration.module.css';

function validate(data) {
  const errors = {};
  if (!data.name || data.name.trim().length < 2) errors.name = 'Mínimo 2 caracteres';
  const age = parseInt(data.age);
  if (!data.age || isNaN(age) || age < 5 || age > 99) errors.age = 'Edad entre 5 y 99';
  if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.email = 'Correo inválido';
  if (!data.symbol) errors.symbol = 'Selecciona un símbolo';
  return errors;
}

function PlayerForm({ playerNumber, variant, formData, onChange, onSymbolChange, otherSymbol }) {
  const errors = validate(formData);
  const isTouched = formData._touched;

  return (
    <div className={`${styles.playerForm} ${variant === 'magenta' ? styles.player2 : ''}`}>
      <div className={styles.playerTitle}>
        {variant === 'magenta'
          ? <span style={{ color: 'var(--color-magenta)' }}>Jugador 2</span>
          : <span style={{ color: 'var(--color-cyan)' }}>Jugador {playerNumber}</span>}
      </div>

      <NeonInput
        label="Nombre"
        placeholder="Ingresa tu nombre"
        value={formData.name}
        onChange={e => onChange('name', e.target.value)}
        error={isTouched && errors.name}
      />
      <NeonInput
        label="Edad"
        type="number"
        placeholder="Tu edad"
        value={formData.age}
        onChange={e => onChange('age', e.target.value)}
        error={isTouched && errors.age}
        min="5"
        max="99"
      />
      <NeonInput
        label="Correo electrónico"
        type="email"
        placeholder="correo@ejemplo.com"
        value={formData.email}
        onChange={e => onChange('email', e.target.value)}
        error={isTouched && errors.email}
      />

      <div className={styles.symbolPicker}>
        <span className={styles.symbolLabel}>Símbolo</span>
        <div className={styles.symbols}>
          {['X', 'O'].map(sym => (
            <button
              key={sym}
              className={`${styles.symbolBtn} ${formData.symbol === sym ? styles.selected : ''}`}
              onClick={() => onSymbolChange(sym)}
              disabled={otherSymbol === sym}
              type="button"
            >
              {sym}
            </button>
          ))}
        </div>
        {isTouched && errors.symbol && (
          <span style={{ color: 'var(--color-error)', fontSize: '0.75rem', fontFamily: 'var(--font-mono)' }}>
            {errors.symbol}
          </span>
        )}
      </div>
    </div>
  );
}

const EMPTY_FORM = { name: '', age: '', email: '', symbol: '', _touched: false };

export function PlayerRegistration() {
  const { gameMode, goToGame, goToMenu, backendOnline, setCurrentGameId, activeCompany } = useGame();
  const [p1, setP1] = useState({ ...EMPTY_FORM, symbol: 'X' });
  const [p2, setP2] = useState({ ...EMPTY_FORM, symbol: 'O' });
  const [loading, setLoading] = useState(false);

  const updateP1 = (field, value) => setP1(prev => ({ ...prev, [field]: value, _touched: true }));
  const updateP2 = (field, value) => setP2(prev => ({ ...prev, [field]: value, _touched: true }));

  const handleP1Symbol = (sym) => {
    setP1(prev => ({ ...prev, symbol: sym }));
    setP2(prev => ({ ...prev, symbol: sym === 'X' ? 'O' : 'X' }));
  };
  const handleP2Symbol = (sym) => {
    setP2(prev => ({ ...prev, symbol: sym }));
    setP1(prev => ({ ...prev, symbol: sym === 'X' ? 'O' : 'X' }));
  };

  const p1Errors = validate(p1);
  const p2Errors = gameMode === 'duo' ? validate(p2) : {};
  const canStart = Object.keys(p1Errors).length === 0 && Object.keys(p2Errors).length === 0;

  const handleStart = async () => {
    setP1(prev => ({ ...prev, _touched: true }));
    setP2(prev => ({ ...prev, _touched: true }));
    if (!canStart) return;

    setLoading(true);
    try {
      let player1Data = { id: null, name: p1.name, symbol: p1.symbol, isCPU: false };
      let player2Data = {
        id: null,
        name: gameMode === 'solo' ? 'CPU' : p2.name,
        symbol: gameMode === 'solo' ? (p1.symbol === 'X' ? 'O' : 'X') : p2.symbol,
        isCPU: gameMode === 'solo',
      };

      if (backendOnline) {
        const companyId = activeCompany?.id || null;

        const saved1 = await registerPlayer({
          name: p1.name, age: parseInt(p1.age), email: p1.email,
          symbol: p1.symbol, company_id: companyId,
        });
        if (saved1) player1Data.id = saved1.id;

        if (gameMode === 'duo') {
          const saved2 = await registerPlayer({
            name: p2.name, age: parseInt(p2.age), email: p2.email,
            symbol: p2.symbol, company_id: companyId,
          });
          if (saved2) player2Data.id = saved2.id;
        }

        const game = await createGame({
          player1_id: player1Data.id,
          player2_id: player2Data.id,
          mode: gameMode,
        });
        if (game) setCurrentGameId(game.game_id);
      }

      goToGame(player1Data, player2Data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.screen}>
      <h2 className={styles.title}>Registro de Jugadores</h2>

      {/* Indicador de empresa activa */}
      {activeCompany ? (
        <p className={styles.companyBadge}>
          Evento activo: <strong>{activeCompany.name}</strong>
        </p>
      ) : (
        <p className={styles.subtitle}>
          {gameMode === 'solo' ? 'Modo 1 Jugador — vs CPU Minimax' : 'Modo 2 Jugadores — Local'}
        </p>
      )}

      <div className={styles.forms}>
        <PlayerForm
          playerNumber={1}
          variant="cyan"
          formData={p1}
          onChange={updateP1}
          onSymbolChange={handleP1Symbol}
          otherSymbol={gameMode === 'duo' ? p2.symbol : null}
        />

        {gameMode === 'duo' && (
          <>
            <div className={styles.divider}>VS</div>
            <PlayerForm
              playerNumber={2}
              variant="magenta"
              formData={p2}
              onChange={updateP2}
              onSymbolChange={handleP2Symbol}
              otherSymbol={p1.symbol}
            />
          </>
        )}

        {gameMode === 'solo' && (
          <>
            <div className={styles.divider}>VS</div>
            <div className={`${styles.playerForm} ${styles.player2}`}
              style={{ justifyContent: 'center', alignItems: 'center', minHeight: 240 }}>
              <div className={styles.playerTitle}>
                <span style={{ color: 'var(--color-magenta)' }}>CPU</span>
              </div>
              <div style={{
                fontFamily: 'var(--font-title)', fontSize: '4rem',
                color: 'var(--color-magenta)', textShadow: 'var(--glow-magenta)', marginTop: '1rem'
              }}>
                {p1.symbol === 'X' ? 'O' : 'X'}
              </div>
              <div style={{
                fontFamily: 'var(--font-mono)', fontSize: '0.8rem',
                color: 'var(--color-gray-light)', marginTop: '0.5rem', letterSpacing: '0.1em'
              }}>
                Minimax — Invencible
              </div>
            </div>
          </>
        )}
      </div>

      <div className={styles.actions}>
        <GlowButton size="large" onClick={handleStart} disabled={loading}>
          {loading ? 'Iniciando...' : 'Iniciar Partida'}
        </GlowButton>
        <GlowButton size="small" variant="magenta" onClick={goToMenu}>
          Volver al Menú
        </GlowButton>
      </div>
    </div>
  );
}
