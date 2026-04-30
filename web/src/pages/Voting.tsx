import { useState } from 'react';
import { EVENTS } from '@imposter/shared';
import { useSessionStore, useRoomStore } from '../store';
import { socketEmit } from '../socket';
import { useCountdown } from '../hooks/useCountdown';

export default function Voting() {
  const { playerId } = useSessionStore();
  const { room, voteUpdate, error, setError } = useRoomStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [voted, setVoted] = useState(false);

  const remaining = useCountdown(room?.phaseEndsAt ?? null);

  if (!room) return null;

  const me = room.players[playerId!];
  const hasVoted = me?.hasVoted ?? voted;
  const candidates = Object.values(room.players).filter((p) => p.id !== playerId && p.isConnected);

  const votedCount = voteUpdate?.votedCount ?? Object.values(room.players).filter((p) => p.hasVoted).length;
  const totalNeeded = voteUpdate?.totalNeeded ?? Object.values(room.players).filter((p) => p.isConnected).length;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;
  const urgent = remaining <= 15;

  function castVote() {
    if (!selected) return;
    socketEmit(EVENTS.VOTE_CAST, { targetPlayerId: selected });
    setVoted(true);
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Vote</h1>
          <div className={`timer${urgent ? ' urgent' : ''}`} style={{ fontSize: '1.5rem' }}>
            {timeStr}
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <div className="muted">Who is the imposter?</div>
          <div style={{ marginTop: '0.25rem' }}>
            <strong>{votedCount}</strong> / {totalNeeded} voted
          </div>
        </div>

        {error && (
          <div className="error-banner" onClick={() => setError(null)} style={{ cursor: 'pointer' }}>
            {error}
          </div>
        )}

        {hasVoted ? (
          <div className="card" style={{ textAlign: 'center' }}>
            <p>Vote cast. Waiting for others…</p>
          </div>
        ) : (
          <div className="stack">
            {candidates.map((p) => (
              <button
                key={p.id}
                className={`vote-btn${selected === p.id ? ' selected' : ''}`}
                onClick={() => setSelected(p.id)}
              >
                {p.displayName}
              </button>
            ))}
            <button onClick={castVote} disabled={!selected}>
              Confirm Vote
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
