import { createContext, useContext, useState, useEffect } from 'react';
import { checkBackend } from '../utils/api';

const GameContext = createContext(null);

export const SCREENS = {
  MENU: 'menu',
  REGISTRATION: 'registration',
  GAME: 'game',
  VICTORY: 'victory',
  SETTINGS: 'settings',
};

function loadActiveCompany() {
  try {
    const stored = localStorage.getItem('triqui_active_company');
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function GameProvider({ children }) {
  const [screen, setScreen] = useState(SCREENS.MENU);
  const [gameMode, setGameMode] = useState(null);
  const [player1, setPlayer1] = useState(null);
  const [player2, setPlayer2] = useState(null);
  const [gameResult, setGameResult] = useState(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [currentGameId, setCurrentGameId] = useState(null);
  // Empresa activa: persiste entre recargas vía localStorage
  const [activeCompany, setActiveCompany] = useState(loadActiveCompany);

  useEffect(() => {
    checkBackend().then(online => setBackendOnline(online));
  }, []);

  const startGame = (mode) => {
    setGameMode(mode);
    setScreen(SCREENS.REGISTRATION);
  };

  const goToGame = (p1, p2) => {
    setPlayer1(p1);
    setPlayer2(p2);
    setScreen(SCREENS.GAME);
  };

  const goToVictory = (result) => {
    setGameResult(result);
    setScreen(SCREENS.VICTORY);
  };

  const goToMenu = () => {
    setScreen(SCREENS.MENU);
    setPlayer1(null);
    setPlayer2(null);
    setGameResult(null);
    setCurrentGameId(null);
  };

  const goToRegistration = () => {
    setPlayer1(null);
    setPlayer2(null);
    setGameResult(null);
    setCurrentGameId(null);
    setScreen(SCREENS.REGISTRATION);
  };

  // Iniciar sesión para una empresa — persiste en localStorage
  const startCompanySession = (company) => {
    setActiveCompany(company);
    localStorage.setItem('triqui_active_company', JSON.stringify(company));
    goToMenu();
  };

  // Terminar sesión de empresa
  const endCompanySession = () => {
    setActiveCompany(null);
    localStorage.removeItem('triqui_active_company');
  };

  return (
    <GameContext.Provider value={{
      screen, setScreen,
      gameMode,
      player1, player2,
      gameResult,
      backendOnline,
      currentGameId, setCurrentGameId,
      activeCompany,
      startGame,
      goToGame,
      goToVictory,
      goToMenu,
      goToRegistration,
      startCompanySession,
      endCompanySession,
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame debe usarse dentro de GameProvider');
  return ctx;
}
