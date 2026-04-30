import { useEffect, useState } from 'react';
import { useSessionStore, useRoomStore } from './store';
import { connectSocket } from './socket';
import Home from './pages/Home';
import Lobby from './pages/Lobby';
import Discussion from './pages/Discussion';
import Voting from './pages/Voting';
import Results from './pages/Results';
import LocalGame from './pages/LocalGame';

type Mode = 'pick' | 'online' | 'local';

export default function App() {
  const { token, roomCode } = useSessionStore();
  const { room } = useRoomStore();
  const [mode, setMode] = useState<Mode>('pick');

  // Reconnect on page reload if session + roomCode are persisted
  useEffect(() => {
    if (token && roomCode && !room) {
      setMode('online');
      connectSocket(token, roomCode);
    }
  }, []);

  // Once connected to a room, lock into online mode
  useEffect(() => {
    if (room) setMode('online');
  }, [!!room]);

  if (mode === 'local') {
    return <LocalGame onBack={() => setMode('pick')} />;
  }

  if (mode === 'online' || (token && roomCode)) {
    if (!room) return <Home />;

    switch (room.phase) {
      case 'lobby':      return <Lobby />;
      case 'assigning':
        return (
          <div className="container">
            <div className="stack" style={{ marginTop: '2rem', alignItems: 'center' }}>
              <p>Starting game…</p>
            </div>
          </div>
        );
      case 'discussion': return <Discussion />;
      case 'voting':     return <Voting />;
      case 'results':
      case 'ended':      return <Results />;
      default:           return <Home />;
    }
  }

  // Mode picker
  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '3rem' }}>
        <h1>Imposter Game</h1>
        <p className="muted">
          One player is secretly the imposter — find them before it's too late.
        </p>

        <hr className="divider" />

        <button onClick={() => setMode('online')} style={{ width: '100%' }}>
          Play Online
        </button>
        <p className="muted" style={{ textAlign: 'center', fontSize: '0.8rem', marginTop: '-0.5rem' }}>
          Multiple devices — each player uses their own phone
        </p>

        <button onClick={() => setMode('local')} className="secondary" style={{ width: '100%' }}>
          Play Local
        </button>
        <p className="muted" style={{ textAlign: 'center', fontSize: '0.8rem', marginTop: '-0.5rem' }}>
          Pass-the-device — one phone shared at the table
        </p>
      </div>
    </div>
  );
}
