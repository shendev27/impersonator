import { resetToLobby } from '@imposter/shared';
import { useLocalStore } from '../../local/localStore';

export default function LocalResults() {
  const { room, setRoom, setPeekIndex, setVoteIndex, clearGame } = useLocalStore();

  if (!room?.lastResult) return null;

  const result = room.lastResult;
  const crewWon = result.winningSide === 'crew';
  const accused = result.accusedPlayerId
    ? room.players[result.accusedPlayerId]?.displayName ?? result.accusedPlayerId
    : 'Nobody';

  function playAgain() {
    if (!room) return;
    const lobby = resetToLobby(room, Date.now());
    setRoom(lobby);
    setPeekIndex(0);
    setVoteIndex(0);
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Results</h1>
          <button className="ghost" style={{ fontSize: '0.875rem', padding: '0.3rem 0.75rem' }} onClick={clearGame}>
            End Game
          </button>
        </div>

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
          </div>
        </div>

        <button onClick={playAgain}>Play Again</button>
      </div>
    </div>
  );
}
