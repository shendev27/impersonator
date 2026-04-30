import { useLocalStore } from '../local/localStore';
import LocalSetup from './local/LocalSetup';
import LocalPeek from './local/LocalPeek';
import LocalDiscussion from './local/LocalDiscussion';
import LocalVoting from './local/LocalVoting';
import LocalResults from './local/LocalResults';

interface Props {
  onBack: () => void;
}

export default function LocalGame({ onBack }: Props) {
  const { room, peekIndex } = useLocalStore();

  if (!room) return <LocalSetup onBack={onBack} />;

  const players = Object.values(room.players);

  // Peek phase: all players must see their word before discussion begins
  if (room.phase === 'discussion' && peekIndex < players.length) {
    return <LocalPeek />;
  }

  switch (room.phase) {
    case 'discussion': return <LocalDiscussion />;
    case 'voting':     return <LocalVoting />;
    case 'results':    return <LocalResults />;
    default:           return <LocalSetup onBack={onBack} />;
  }
}
