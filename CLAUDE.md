Project: Imposter Game
A cross-platform multiplayer social deduction game. Players join a room, one is secretly the imposter, and the group votes to identify them.

Stack: TypeScript everywhere. React + Vite (web), Fastify + Socket.IO (server), SQLite (persistence), shared workspace for types and game logic.
Scale target: 3–10 players per room. Small, ephemeral rooms. Do not over-engineer for scale.
Modes: Online multiplayer (WebSocket) and local pass-the-device. Both share the same game engine.


Architectural Rules (non-negotiable)

The server is authoritative. Clients never compute role assignment, word assignment, vote tallies, or win conditions. They render projections of server state and emit intent.
Shared types live in shared/. If a type is used by both server/ and web/, it goes in shared/src/types.ts or shared/src/events.ts. Never duplicate a type across workspaces.
The game engine is pure. shared/src/gameEngine/ takes state in, returns state out. No I/O, no WebSocket, no DB, no Date.now() inside core logic — pass timestamps in. This is what makes it reusable for local mode and unit-testable.
Per-player projection happens in exactly one file: server/src/state/projection.ts. The imposter's word, other players' votes mid-round, and any private data must be filtered there before broadcast. If you find yourself filtering elsewhere, stop and move it.
WebSocket handlers stay thin. Each handler in server/src/ws/handlers/ should be under ~50 lines. They validate input, call the engine, broadcast the result. Game logic does not live in handlers.
No new dependencies without justification. If a five-line utility solves it, write the five lines. Especially avoid CSS frameworks, ORMs, and state management libraries beyond Zustand.


Workspace Layout
shared/    # Types, event constants, pure game engine. Imported by both server and web.
server/    # Fastify HTTP + Socket.IO gateway + SQLite. Owns all live room state in memory.
web/       # React + Vite. Online mode talks to server via WS; local mode imports shared/ directly.
When making changes, ask: "Does this belong in shared, server, or web?" If it's logic both sides need, it's shared/.

Phase Discipline
This project is built in ordered phases (see the execution blueprint). Do not work ahead. If the current phase is "WS Gateway," do not start writing React views. Reasons:

Each phase locks contracts the next phase depends on. Working ahead means rework.
Phases are sized to fit in a single Claude Code session without loading the whole repo into context.
Tests written at the end of each phase are the debugging tool for the next.

If you believe a phase needs to expand or reorder, say so explicitly and wait for confirmation before doing it.

Coding Conventions

TypeScript strict mode. No any unless you've left a comment explaining why and there's no alternative.
Named exports over default exports, except for React route components.
Event names are constants, not string literals. Defined in shared/src/events.ts and imported on both sides.
Errors are typed. Server emits { type: 'error', payload: { code, message } } — never throw across the WS boundary.
No silent catches. If you try/catch, either handle it meaningfully or log and rethrow.
File length: if a file passes ~250 lines, consider splitting. Handlers especially.


State Management

Server live state: in-memory Map<roomCode, Room> in server/src/state/roomStore.ts. This is fine for the 3–10 player scale. Do not introduce Redis.
Server persistent state: SQLite via better-sqlite3. Used for word packs and (eventually) accounts. Migrations live in server/src/db/migrations/.
Client state: Zustand store, one per concern. The room state slice mirrors what the server sends — never derive game-critical state on the client.
Idle cleanup: rooms inactive for 30 minutes get swept. The sweeper lives in roomStore and runs on an interval.


WebSocket Conventions

All events are { type: string, payload: object }.
Client→Server events are requests (intent). Server→Client events are facts (state changes or errors).
After any state change, the server broadcasts the new room:state (projected per player) rather than asking clients to patch. Full snapshots are cheap at this scale and prevent desync.
Reconnection: clients reconnect with their session token; server replays the current room:state. Disconnected players hold their slot for 60 seconds.


UI Constraints
The UI is intentionally plain. Read this before styling anything:

Grayscale palette. System font stack. No gradients, no neon, no animations beyond essential transitions (e.g., phase change fade).
Mobile-first responsive CSS. Test layouts at 360px width before desktop.
No CSS framework. Plain CSS with custom properties in web/src/styles/base.css.
Functional simplicity over visual polish. If you're tempted to add a flourish, don't.


Testing

Game engine has unit tests. Every phase transition, role assignment edge case, vote tie scenario, and win condition has a test in shared/src/gameEngine/*.test.ts. These are the cheapest bugs to catch.
WS handlers get integration tests once Phase 3 lands — spin up the server, connect two clients, assert state.
Don't test React components unless they contain real logic. Most views are thin.


What Not to Build (yet)
The blueprint reserves namespace for these but they are explicitly out of scope until core works end-to-end and is deployed:

User accounts, OAuth, password auth (M1 uses UUID session tokens only)
PWA / service worker
Analytics / telemetry
Multiple imposters (the engine accepts a count param, but UI exposes only 1)
Moderation, kick, reports
Animations, sound, theming

If a request implies one of these, flag it and confirm before building.

Working with the Engine
The pure game engine in shared/src/gameEngine/ is the heart of the project. Rules for editing it:

Functions take state, return new state. No mutation of inputs.
No imports from server/ or web/. The engine must be runnable in any JS environment.
Randomness is injected, not called. Pass an rng function in. This makes tests deterministic.
Time is injected. Pass now: number in. Same reason.
Adding a phase or transition? Update phases.ts, the type union, and add a test. In that order.


Deployment Notes

Backend: Fly.io or Railway, single region, persistent volume for SQLite.
Frontend: Cloudflare Pages.
CORS + WS origin allowlist must be configured before going live — frontend domain only.
/health endpoint exists for uptime checks. Do not remove it.


When You're Unsure

If a request is ambiguous, ask one focused question rather than guessing across multiple dimensions.
If a request conflicts with a rule above, surface the conflict before proceeding.
If you find yourself disabling strict TypeScript, adding a state-management library, or building UI flourishes, pause and confirm.

The goal is a working, deployable game with clean separation between logic, transport, and presentation. Everything else is secondary.