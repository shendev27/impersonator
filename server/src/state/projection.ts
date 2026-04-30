import type { Room, Player, ProjectedRoom, PublicPlayer } from '@imposter/shared';

export function toPublicPlayer(player: Player): PublicPlayer {
  return {
    id: player.id,
    displayName: player.displayName,
    isHost: player.isHost,
    isReady: player.isReady,
    isConnected: player.isConnected,
    hasVoted: player.hasVoted,
  };
}

/**
 * Produces the room snapshot safe to send to a specific player.
 * This is the single place where private data (role, word, opponent votes) is filtered.
 */
export function projectRoom(room: Room, playerId: string): ProjectedRoom {
  const requesting = room.players[playerId];

  const players: Record<string, PublicPlayer> = {};
  for (const [id, player] of Object.entries(room.players)) {
    players[id] = toPublicPlayer(player);
  }

  return {
    code: room.code,
    hostId: room.hostId,
    players,
    phase: room.phase,
    roundNumber: room.roundNumber,
    settings: room.settings,
    phaseEndsAt: room.phaseEndsAt,
    chatLog: room.chatLog,
    lastResult: room.lastResult,
    myWord: requesting?.word ?? null,
    isImposter: requesting?.role === 'imposter',
  };
}
