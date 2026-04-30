import { useState } from 'react';
import { submitVote, finalizeRound } from '@imposter/shared';
import { useLocalStore } from '../../local/localStore';

export default function LocalVoting() {
  const { room, voteIndex, setRoom, setVoteIndex } = useLocalStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  if (!room) return null;

  const players = Object.values(room.players);
  const voter = players[voteIndex];
  if (!voter) return null;

  const candidates = players.filter((p) => p.id !== voter.id);
  const isLast = voteIndex === players.length - 1;

  function confirmVote() {
    if (!selected || !room) return;
    const updated = submitVote(room, voter.id, selected);
    setSelected(null);
    setRevealed(false);

    if (isLast) {
      setRoom(finalizeRound(updated, Math.random, Date.now()));
    } else {
      setRoom(updated);
      setVoteIndex(voteIndex + 1);
    }
  }

  if (!revealed) {
    return (
      <div className="container">
        <div className="stack" style={{ marginTop: '2rem', alignItems: 'center', textAlign: 'center' }}>
          <h1>Voting</h1>
          <p className="muted">
            {voteIndex + 1} of {players.length}
          </p>
          <div className="card" style={{ width: '100%', padding: '2rem' }}>
            <p style={{ marginBottom: '1rem' }}>
              Pass the device to <strong>{voter.displayName}</strong>
            </p>
            <button onClick={() => setRevealed(true)} style={{ width: '100%' }}>
              Tap to vote
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '1rem' }}>
        <h1>{voter.displayName}'s Vote</h1>
        <p className="muted">Who do you think is the imposter?</p>

        {candidates.map((p) => (
          <button
            key={p.id}
            className={`vote-btn${selected === p.id ? ' selected' : ''}`}
            onClick={() => setSelected(p.id)}
          >
            {p.displayName}
          </button>
        ))}

        <button onClick={confirmVote} disabled={!selected}>
          {isLast ? 'Reveal Results' : `Confirm — pass to ${players[voteIndex + 1]?.displayName}`}
        </button>
      </div>
    </div>
  );
}
