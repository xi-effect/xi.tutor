import { useCallStore } from '@xipkg/calls-store';

// Disconnected может прийти до отклонения connect. Второго события после
// остановки повторов уже не будет, поэтому завершаем всю сессию здесь.
export function guardRoomConnect<Args extends [string, string, ...unknown[]]>(
  room: { connect: (...args: Args) => Promise<void>; readonly state: string },
  onMissing: () => void,
) {
  const original = room.connect;
  let attempt = 0;
  const guarded = async (...args: Args) => {
    const current = ++attempt;
    try {
      await original.apply(room, args);
    } catch (error) {
      const { token, connect } = useCallStore.getState();
      if (
        current === attempt &&
        connect &&
        token === args[1] &&
        room.state === 'disconnected' &&
        /\broom does not exist\b/i.test(error instanceof Error ? error.message : String(error))
      ) {
        useCallStore.setState({
          connect: false,
          isStarted: false,
          isConnecting: false,
          token: undefined,
          mode: 'full',
          activeBoardId: undefined,
          activeMaterialKind: undefined,
          activeClassroom: undefined,
          localFullView: false,
          screenShareStageIdentity: null,
          raisedHands: [],
          isHandRaised: false,
        });
        onMissing();
      }
      throw error;
    }
  };
  room.connect = guarded;
  return () => {
    attempt++;
    if (room.connect === guarded) room.connect = original;
  };
}
