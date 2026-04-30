import { useState } from 'react';
import { useLocalStore } from '../../local/localStore';

export default function LocalPeek() {
  const { room, peekIndex, setPeekIndex } = useLocalStore();
  const [revealed, setRevealed] = useState(false);

  if (!room) return null;

  const players = Object.values(room.players);
  const current = players[peekIndex];
  if (!current) return null;

  const isImposter = current.role === 'imposter';
  const word = current.word;
  const isLast = peekIndex === players.length - 1;

  function next() {
    setRevealed(false);
    setPeekIndex(peekIndex + 1);
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '2rem', alignItems: 'center', textAlign: 'center' }}>
        <h1>Word Reveal</h1>
        <p className="muted">
          {peekIndex + 1} of {players.length} players
        </p>

        <div className="card" style={{ width: '100%', padding: '2rem' }}>
          <p style={{ marginBottom: '1rem' }}>
            Pass the device to <strong>{current.displayName}</strong>
          </p>

          {!revealed ? (
            <button onClick={() => setRevealed(true)} style={{ width: '100%' }}>
              Tap to reveal your word
            </button>
          ) : (
            <div className="stack" style={{ alignItems: 'center', gap: '1rem' }}>
              {isImposter ? (
                <>
                  <div className="word-reveal" style={{ color: '#800', width: '100%' }}>
                    IMPOSTER
                  </div>
                  {word && (
                    <p className="muted">Your word: <strong>{word}</strong></p>
                  )}
                </>
              ) : (
                <div className="word-reveal" style={{ width: '100%' }}>{word}</div>
              )}
              <button onClick={() => setRevealed(false)} className="secondary" style={{ width: '100%' }}>
                Hide
              </button>
              <button onClick={next} style={{ width: '100%' }}>
                {isLast ? 'Start Discussion' : `Done — pass to ${players[peekIndex + 1]?.displayName}`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
