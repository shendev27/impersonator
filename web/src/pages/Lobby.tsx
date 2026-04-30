import { useState } from 'react';
import { EVENTS, MIN_PLAYERS } from '@imposter/shared';
import type { ProjectedRoom } from '@imposter/shared';
import { useSessionStore, useRoomStore } from '../store';
import { socketEmit, disconnectSocket } from '../socket';

function LobbyView({ room }: { room: ProjectedRoom }) {
  const { playerId, setRoomCode } = useSessionStore();
  const { error, setError, clearRoom } = useRoomStore();
  const [ready, setReady] = useState(false);

  const players = Object.values(room.players);
  const me = playerId ? room.players[playerId] : undefined;
  const isHost = me?.isHost ?? false;
  const readyCount = players.filter((p) => p.isReady).length;
  const canStart = isHost && players.length >= MIN_PLAYERS;

  function toggleReady() {
    const next = !ready;
    setReady(next);
    socketEmit(EVENTS.PLAYER_READY, { ready: next });
  }

  function startGame() {
    socketEmit(EVENTS.HOST_START_GAME, { packId: room.settings.packId });
  }

  function leaveRoom() {
    disconnectSocket();
    clearRoom();
    setRoomCode(null);
  }

  function copyCode() {
    navigator.clipboard.writeText(room.code).catch(() => {});
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Lobby</h1>
          <button className="ghost" style={{ fontSize: '0.875rem', padding: '0.3rem 0.75rem' }} onClick={leaveRoom}>
            Leave
          </button>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <div className="label">Room Code</div>
          <div className="room-code" style={{ cursor: 'pointer' }} onClick={copyCode} title="Click to copy">
            {room.code}
          </div>
          <div className="muted" style={{ marginTop: '0.25rem' }}>Share this code with friends</div>
        </div>

        <div>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <h2>Players ({players.length})</h2>
            <span className="muted">{readyCount} ready</span>
          </div>
          <div className="card" style={{ padding: '0 var(--gap)' }}>
            {players.map((p) => (
              <div key={p.id} className="player-row">
                <span style={{ flex: 1 }}>{p.displayName}</span>
                {p.isHost && <span className="badge host">host</span>}
                {p.isReady && <span className="badge ready">ready</span>}
                {!p.isConnected && <span className="badge">away</span>}
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="error-banner" onClick={() => setError(null)} style={{ cursor: 'pointer' }}>
            {error}
          </div>
        )}

        <div className="stack">
          {!isHost && (
            <button className={ready ? 'secondary' : ''} onClick={toggleReady}>
              {ready ? 'Not Ready' : 'Ready'}
            </button>
          )}
          {isHost && (
            <>
              <button onClick={startGame} disabled={!canStart}>
                Start Game
              </button>
              {players.length < MIN_PLAYERS && (
                <p className="muted" style={{ textAlign: 'center' }}>
                  Need at least {MIN_PLAYERS} players to start
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Lobby() {
  const { room } = useRoomStore();
  if (!room) return null;
  return <LobbyView room={room} />;
}
