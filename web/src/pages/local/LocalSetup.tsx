import { useState, useEffect } from 'react';
import { startGame, beginDiscussion, MIN_PLAYERS } from '@imposter/shared';
import type { Room, Player, GameSettings } from '@imposter/shared';
import { useLocalStore } from '../../local/localStore';
import { randomFallbackPair } from '../../local/wordPairsFallback';
import { apiGetPacks } from '../../api';

const DEFAULT_SETTINGS: GameSettings = {
  packId: 'local',
  imposterMode: 'no_word',
  discussionSeconds: 120,
  votingSeconds: 60,
};

interface Props {
  onBack: () => void;
}

export default function LocalSetup({ onBack }: Props) {
  const { setRoom, setPeekIndex } = useLocalStore();
  const [names, setNames] = useState<string[]>(['', '', '']);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [packs, setPacks] = useState<{ id: string; name: string }[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiGetPacks()
      .then((d) => {
        setPacks(d.packs);
        if (d.packs.length > 0) setSettings((s) => ({ ...s, packId: d.packs[0].id }));
      })
      .catch(() => {});
  }, []);

  function setName(i: number, val: string) {
    setNames((prev) => prev.map((n, idx) => (idx === i ? val : n)));
  }

  function addPlayer() {
    if (names.length < 10) setNames((prev) => [...prev, '']);
  }

  function removePlayer(i: number) {
    if (names.length > 3) setNames((prev) => prev.filter((_, idx) => idx !== i));
  }

  function startLocal() {
    const validNames = names.map((n) => n.trim()).filter(Boolean);
    if (validNames.length < MIN_PLAYERS) {
      setErr(`Need at least ${MIN_PLAYERS} players`);
      return;
    }
    if (new Set(validNames).size !== validNames.length) {
      setErr('Player names must be unique');
      return;
    }
    setErr(null);

    const now = Date.now();
    const players: Record<string, Player> = {};
    validNames.forEach((name, i) => {
      const id = `local-${i}`;
      players[id] = {
        id,
        displayName: name,
        isHost: i === 0,
        isReady: true,
        isConnected: true,
        socketId: null,
        role: null,
        word: null,
        hasVoted: false,
        voteTarget: null,
      };
    });

    const lobby: Room = {
      code: 'LOCAL',
      hostId: 'local-0',
      players,
      phase: 'lobby',
      roundNumber: 1,
      settings,
      currentWordPair: null,
      phaseEndsAt: null,
      chatLog: [],
      lastResult: null,
      createdAt: now,
      lastActivityAt: now,
    };

    // Pick a word pair: try server packs, fall back to bundled list
    let wordPair = randomFallbackPair(Math.random);
    if (packs.length > 0) {
      const matched = packs.find((p) => p.id === settings.packId);
      if (!matched) wordPair = randomFallbackPair(Math.random);
    }

    const assigned = startGame(lobby, wordPair, Math.random, now);
    const discussing = beginDiscussion(assigned, now);

    setRoom(discussing);
    setPeekIndex(0);
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Local Game</h1>
          <button className="ghost" style={{ fontSize: '0.875rem', padding: '0.3rem 0.75rem' }} onClick={onBack}>
            Back
          </button>
        </div>

        <div>
          <h2 style={{ marginBottom: '0.5rem' }}>Players</h2>
          <div className="stack" style={{ gap: '0.5rem' }}>
            {names.map((name, i) => (
              <div key={i} className="row">
                <input
                  value={name}
                  onChange={(e) => setName(i, e.target.value)}
                  placeholder={`Player ${i + 1}`}
                  maxLength={30}
                />
                {names.length > 3 && (
                  <button className="ghost" style={{ flexShrink: 0, padding: '0.5rem 0.75rem' }} onClick={() => removePlayer(i)}>
                    ✕
                  </button>
                )}
              </div>
            ))}
            {names.length < 10 && (
              <button className="secondary" onClick={addPlayer}>
                + Add Player
              </button>
            )}
          </div>
        </div>

        <div>
          <h2 style={{ marginBottom: '0.5rem' }}>Settings</h2>
          <div className="card stack" style={{ gap: '0.75rem' }}>
            {packs.length > 0 && (
              <div>
                <div className="label" style={{ marginBottom: '0.25rem' }}>Word Pack</div>
                <select
                  value={settings.packId}
                  onChange={(e) => setSettings((s) => ({ ...s, packId: e.target.value }))}
                  style={{ fontFamily: 'inherit', fontSize: '1rem', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: '100%', background: 'var(--bg)' }}
                >
                  {packs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  <option value="local">Bundled (offline)</option>
                </select>
              </div>
            )}

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>Discussion</span>
              <select
                value={settings.discussionSeconds}
                onChange={(e) => setSettings((s) => ({ ...s, discussionSeconds: Number(e.target.value) }))}
                style={{ fontFamily: 'inherit', fontSize: '1rem', padding: '0.35rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)' }}
              >
                {[60, 90, 120, 180, 240, 300].map((s) => <option key={s} value={s}>{s / 60} min</option>)}
              </select>
            </div>

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>Voting</span>
              <select
                value={settings.votingSeconds}
                onChange={(e) => setSettings((s) => ({ ...s, votingSeconds: Number(e.target.value) }))}
                style={{ fontFamily: 'inherit', fontSize: '1rem', padding: '0.35rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)' }}
              >
                {[30, 45, 60, 90, 120].map((s) => <option key={s} value={s}>{s}s</option>)}
              </select>
            </div>

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>Imposter mode</span>
              <select
                value={settings.imposterMode}
                onChange={(e) => setSettings((s) => ({ ...s, imposterMode: e.target.value as 'no_word' | 'alt_word' }))}
                style={{ fontFamily: 'inherit', fontSize: '1rem', padding: '0.35rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)' }}
              >
                <option value="no_word">No word</option>
                <option value="alt_word">Alt word</option>
              </select>
            </div>
          </div>
        </div>

        {err && <div className="error-banner">{err}</div>}

        <button onClick={startLocal}>Start Game</button>
      </div>
    </div>
  );
}
