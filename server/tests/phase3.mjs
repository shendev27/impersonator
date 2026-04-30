/**
 * Phase 3 integration test — run with: node server/tests/phase3.mjs
 * Tests: two clients join, see each other, toggle ready, disconnect + reconnect.
 */
import { io as ioClient } from 'socket.io-client';

const BASE = 'http://localhost:3001';

async function post(path, body) {
  const r = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.json();
}

/** Connects and returns [socket, initialRoomState]. */
function connect(token, roomCode) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(BASE, {
      query: { token, roomCode },
      transports: ['websocket'],
    });
    socket.once('room:state', (state) => resolve([socket, state]));
    socket.once('connect_error', reject);
    setTimeout(() => reject(new Error('connect timeout')), 3000);
  });
}

function nextEvent(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

function pass(label) { console.log(`  ✓ ${label}`); }
function fail(label, e) { console.error(`  ✗ ${label}:`, e?.message ?? e); process.exitCode = 1; }

async function run() {
  console.log('\n=== Phase 3 WS integration test ===\n');

  // Sessions
  const alice = await post('/session', { displayName: 'Alice' });
  const bob   = await post('/session', { displayName: 'Bob' });
  pass('Created sessions for Alice and Bob');

  // Room
  const { code } = await post('/rooms', { token: alice.token });
  pass(`Created room: ${code}`);

  // Alice connects (she is the host)
  const [aliceSocket, aliceInitialState] = await connect(alice.token, code);
  if (aliceInitialState.room.code !== code) fail('Alice initial state has correct room code', new Error());
  else pass('Alice connected — received room:state with correct code');

  // Bob connects — Alice should receive player:joined
  const joinedPromise = nextEvent(aliceSocket, 'player:joined');
  const [[bobSocket, bobInitialState], joinedPayload] = await Promise.all([
    connect(bob.token, code),
    joinedPromise,
  ]);
  pass('Bob connected — Alice received player:joined');
  if (joinedPayload.player.displayName !== 'Bob') fail('player:joined displayName', new Error('expected Bob'));
  else pass('player:joined payload has correct displayName');

  // After Bob joins, Alice gets a room:state broadcast — both players visible
  const aliceStateAfterBob = await nextEvent(aliceSocket, 'room:state');
  const count1 = Object.keys(aliceStateAfterBob.room.players).length;
  if (count1 !== 2) fail(`room has 2 players (got ${count1})`, new Error());
  else pass('Alice sees 2 players in room:state after Bob joins');

  // Bob's initial state also has 2 players
  const count2 = Object.keys(bobInitialState.room.players).length;
  if (count2 !== 2) fail(`Bob initial state has 2 players (got ${count2})`, new Error());
  else pass('Bob initial room:state has 2 players');

  // Alice marks herself ready
  const bobSeesReadyPromise = nextEvent(bobSocket, 'room:state');
  aliceSocket.emit('player:ready', { ready: true });
  const stateAfterReady = await bobSeesReadyPromise;
  const aliceInBobView = Object.values(stateAfterReady.room.players).find(p => p.displayName === 'Alice');
  if (!aliceInBobView?.isReady) fail('Alice isReady in Bob view', new Error('not ready'));
  else pass('Bob sees Alice as ready after player:ready');

  // Bob disconnects
  const disconnectedPromise = nextEvent(aliceSocket, 'player:disconnected');
  bobSocket.disconnect();
  const disconnPay = await disconnectedPromise;
  if (disconnPay.playerId !== bob.playerId) fail('player:disconnected playerId', new Error('wrong id'));
  else pass('Alice received player:disconnected when Bob dropped');

  // Bob reconnects within window
  const reconnectedPromise = nextEvent(aliceSocket, 'player:reconnected');
  const [[bobSocket2, bobReconnectState]] = await Promise.all([
    connect(bob.token, code),
    reconnectedPromise.then((pay) => {
      if (pay.playerId !== bob.playerId) fail('player:reconnected playerId', new Error('wrong id'));
      else pass('Alice received player:reconnected when Bob came back');
    }),
  ]);

  const reconnCount = Object.keys(bobReconnectState.room.players).length;
  if (reconnCount !== 2) fail(`Bob sees 2 players after reconnect (got ${reconnCount})`, new Error());
  else pass('Bob initial room:state after reconnect has 2 players');

  // Alice sees Bob connected in next room:state
  const aliceAfterReconn = await nextEvent(aliceSocket, 'room:state');
  const bobInAliceView = Object.values(aliceAfterReconn.room.players).find(p => p.displayName === 'Bob');
  if (!bobInAliceView?.isConnected) fail('Bob shows as connected in Alice view', new Error());
  else pass('Alice sees Bob as connected after his reconnect');

  // Invalid token → connect_error
  await new Promise((resolve) => {
    const bad = ioClient(BASE, { query: { token: 'bad-token', roomCode: code }, transports: ['websocket'] });
    const t = setTimeout(() => { fail('bad token check timed out', new Error()); bad.close(); resolve(null); }, 2000);
    bad.once('connect_error', (e) => {
      clearTimeout(t);
      if (e.message === 'INVALID_TOKEN') pass('Bad token correctly rejected with INVALID_TOKEN');
      else fail('expected INVALID_TOKEN', e);
      bad.close();
      resolve(null);
    });
  });

  aliceSocket.close();
  bobSocket2.close();
  console.log('\n=== All checks complete ===\n');
}

run().catch((e) => { console.error('Fatal:', e); process.exitCode = 1; });
