import { useState } from 'react';
import { apiCreateSession, apiCreateRoom, apiGetRoom } from '../api';
import { useSessionStore } from '../store';
import { connectSocket } from '../socket';

export default function Home() {
  const { token, displayName, setSession, setRoomCode } = useSessionStore();

  const [nameInput, setNameInput] = useState(displayName ?? '');
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function ensureSession(): Promise<string> {
    if (token) return token;
    const s = await apiCreateSession(nameInput.trim());
    setSession(s);
    return s.token;
  }

  async function handleCreate() {
    if (!nameInput.trim()) { setErr('Enter a display name'); return; }
    setBusy(true); setErr(null);
    try {
      const tok = await ensureSession();
      const { code } = await apiCreateRoom(tok);
      setRoomCode(code);
      connectSocket(tok, code);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    const code = codeInput.trim().toUpperCase();
    if (!nameInput.trim()) { setErr('Enter a display name'); return; }
    if (!code) { setErr('Enter a room code'); return; }
    setBusy(true); setErr(null);
    try {
      const summary = await apiGetRoom(code);
      if (!summary.joinable) { setErr('Room is not joinable'); return; }
      const tok = await ensureSession();
      setRoomCode(code);
      connectSocket(tok, code);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <div className="stack" style={{ marginTop: '2rem' }}>
        <h1>Imposter Game</h1>
        <p className="muted">A social deduction game. One player is secretly the imposter — find them before it's too late.</p>

        <hr className="divider" />

        <div className="stack">
          <div>
            <div className="label" style={{ marginBottom: '0.25rem' }}>Your name</div>
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Display name"
              maxLength={30}
              disabled={!!token}
            />
            {token && (
              <span className="muted" style={{ fontSize: '0.75rem', marginTop: '0.2rem', display: 'block' }}>
                Signed in as <strong>{displayName}</strong>
              </span>
            )}
          </div>

          <button onClick={handleCreate} disabled={busy}>
            Create Room
          </button>

          <hr className="divider" />

          <div>
            <div className="label" style={{ marginBottom: '0.25rem' }}>Join existing room</div>
            <div className="row">
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Room code"
                maxLength={6}
                style={{ textTransform: 'uppercase', letterSpacing: '0.1em' }}
              />
              <button onClick={handleJoin} disabled={busy} style={{ flexShrink: 0 }}>
                Join
              </button>
            </div>
          </div>
        </div>

        {err && <div className="error-banner">{err}</div>}
      </div>
    </div>
  );
}
