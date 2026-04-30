import { useState, useRef, useEffect } from 'react';
import { EVENTS } from '@imposter/shared';
import type { ChatMessagePayload } from '@imposter/shared';
import { useSessionStore, useRoomStore } from '../store';
import { socketEmit, getSocket } from '../socket';
import { useCountdown } from '../hooks/useCountdown';

export default function Discussion() {
  const { playerId } = useSessionStore();
  const { room, error, setError } = useRoomStore();
  const [chatText, setChatText] = useState('');
  const [messages, setMessages] = useState<ChatMessagePayload[]>([]);
  const logRef = useRef<HTMLDivElement>(null);

  const remaining = useCountdown(room?.phaseEndsAt ?? null);

  useEffect(() => {
    if (room) {
      setMessages(
        room.chatLog.map((m) => ({
          playerId: m.playerId,
          text: m.text,
          timestamp: m.timestamp,
        })),
      );
    }
  }, [room?.chatLog]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handler = (msg: ChatMessagePayload) => {
      setMessages((prev) => [...prev, msg]);
    };
    socket.on(EVENTS.CHAT_MESSAGE, handler);
    return () => { socket.off(EVENTS.CHAT_MESSAGE, handler); };
  }, []);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages]);

  if (!room) return null;

  const players = room.players;
  const isImposter = room.isImposter;
  const myWord = room.myWord;

  function sendChat(e: React.FormEvent) {
    e.preventDefault();
    const text = chatText.trim();
    if (!text) return;
    socketEmit(EVENTS.CHAT_SEND, { text });
    setChatText('');
  }

  function getDisplayName(pid: string) {
    return players[pid]?.displayName ?? pid;
  }

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;
  const urgent = remaining <= 30;

  return (
    <div className="container" style={{ height: '100vh', maxHeight: '100vh' }}>
      <div className="stack" style={{ height: '100%', paddingTop: '1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Discussion</h1>
          <div className={`timer${urgent ? ' urgent' : ''}`} style={{ fontSize: '1.5rem' }}>
            {timeStr}
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          {isImposter ? (
            <>
              <div className="label">You are</div>
              <div className="word-reveal" style={{ color: '#800' }}>THE IMPOSTER</div>
              {myWord && (
                <div className="muted" style={{ marginTop: '0.5rem' }}>
                  Your word: <strong>{myWord}</strong>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="label">Your word</div>
              <div className="word-reveal">{myWord ?? '???'}</div>
            </>
          )}
        </div>

        {error && (
          <div className="error-banner" onClick={() => setError(null)} style={{ cursor: 'pointer' }}>
            {error}
          </div>
        )}

        <div
          className="chat-log"
          ref={logRef}
          style={{ flex: 1, border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '0.5rem', overflowY: 'auto' }}
        >
          {messages.length === 0 && (
            <span className="muted" style={{ fontStyle: 'italic' }}>Discuss who might be the imposter…</span>
          )}
          {messages.map((m, i) => (
            <div key={i} className="chat-msg">
              <span className="who">{getDisplayName(m.playerId)}</span>
              <span>{m.text}</span>
            </div>
          ))}
        </div>

        <form onSubmit={sendChat} className="row">
          <input
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder="Say something…"
            maxLength={200}
          />
          <button type="submit" disabled={!chatText.trim()} style={{ flexShrink: 0 }}>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
