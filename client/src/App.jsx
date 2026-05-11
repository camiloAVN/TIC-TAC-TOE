import { useGame, SCREENS } from './context/GameContext';
import { MainMenu } from './components/MainMenu';
import { PlayerRegistration } from './components/PlayerRegistration';
import { GameBoard } from './components/GameBoard';
import { VictoryScreen } from './components/VictoryScreen';
import { Settings } from './components/Settings';

export function App() {
  const { screen } = useGame();

  return (
    <>
      {screen === SCREENS.MENU       && <MainMenu />}
      {screen === SCREENS.REGISTRATION && <PlayerRegistration />}
      {screen === SCREENS.GAME       && <GameBoard />}
      {screen === SCREENS.VICTORY    && <VictoryScreen />}
      {screen === SCREENS.SETTINGS   && <Settings />}
    </>
  );
}
