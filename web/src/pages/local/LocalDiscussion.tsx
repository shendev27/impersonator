import { beginVoting } from '@imposter/shared';
import { useLocalStore } from '../../local/localStore';
import { useCountdown } from '../../hooks/useCountdown';

export default function LocalDiscussion() {
  const { room, setRoom, setVoteIndex } = useLocalStore();
  const remaining = useCountdown(room?.phaseEndsAt ?? null);

  if (!room) return null;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;
  const urgent = remaining <= 30;

  function startVoting() {
    if (!room) return;
    setRoom(beginVoting(room, Date.now()));
    setVoteIndex(0);
  }

  if (remaining === 0 && room.phase === 'discussion') {
    startVoting();
    return null;
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '2rem', alignItems: 'center', textAlign: 'center' }}>
        <h1>Discussion</h1>
        <p className="muted">Talk it out — who's the imposter?</p>

        <div className={`timer${urgent ? ' urgent' : ''}`} style={{ fontSize: '4rem', margin: '1rem 0' }}>
          {timeStr}
        </div>

        <button onClick={startVoting} className="secondary" style={{ width: '100%' }}>
          Skip to Voting
        </button>
      </div>
    </div>
  );
}
