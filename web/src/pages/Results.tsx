import { EVENTS } from '@imposter/shared';
import { useSessionStore, useRoomStore } from '../store';
import { socketEmit } from '../socket';

export default function Results() {
  const { playerId } = useSessionStore();
  const { room, error, setError } = useRoomStore();

  if (!room) return null;

  const result = room.lastResult;
  const isHost = room.players[playerId!]?.isHost ?? false;

  function nextRound() {
    socketEmit(EVENTS.HOST_NEXT_ROUND);
  }

  if (!result) {
    return (
      <div className="container">
        <div className="stack" style={{ marginTop: '1rem' }}>
          <h1>Results</h1>
          <p className="muted">Tallying votes…</p>
        </div>
      </div>
    );
  }

  const accused = result.accusedPlayerId
    ? room.players[result.accusedPlayerId]?.displayName ?? result.accusedPlayerId
    : 'Nobody';

  const crewWon = result.winningSide === 'crew';

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '1rem' }}>
        <h1>Results</h1>

        <div className="card" style={{ textAlign: 'center' }}>
          <div className="label">{crewWon ? 'Crew wins!' : 'Imposter wins!'}</div>
          <div style={{ fontSize: '2rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {crewWon ? '🕵️ Caught!' : '🎭 Escaped!'}
          </div>
        </div>

        <div className="card">
          <div className="stack" style={{ gap: '0.5rem' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">Accused</span>
              <strong>{accused}</strong>
            </div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">Was imposter?</span>
              <strong>{result.wasImposter ? 'Yes' : 'No'}</strong>
            </div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">The word</span>
              <strong>{result.word}</strong>
            </div>
            {result.alternateWord && (
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="muted">Imposter's word</span>
                <strong>{result.alternateWord}</strong>
              </div>
            )}
          </div>
        </div>

        <div>
          <h3 style={{ marginBottom: '0.5rem' }}>Votes</h3>
          <div className="card" style={{ padding: '0 var(--gap)' }}>
            {Object.entries(result.votes).map(([voterId, targetId]) => {
              const voter = room.players[voterId]?.displayName ?? voterId;
              const target = room.players[targetId]?.displayName ?? targetId;
              return (
                <div key={voterId} className="player-row">
                  <span style={{ flex: 1 }}>{voter}</span>
                  <span className="muted">→ {target}</span>
                </div>
              );
            })}
            {Object.keys(result.votes).length === 0 && (
              <div className="player-row">
                <span className="muted">No votes were cast</span>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="error-banner" onClick={() => setError(null)} style={{ cursor: 'pointer' }}>
            {error}
          </div>
        )}

        {isHost && (
          <button onClick={nextRound}>Play Again</button>
        )}
        {!isHost && (
          <p className="muted" style={{ textAlign: 'center' }}>Waiting for host to start next round…</p>
        )}
      </div>
    </div>
  );
}
