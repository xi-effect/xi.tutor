/** Повторно читаем публикации на случай замены устройства без события публикации. */
export function watchRecordingRoom(
  room: { readonly state: string },
  stop: () => void,
  sync: () => void,
): () => void {
  const refresh = () => {
    if (room.state === 'disconnected') {
      clearInterval(timer);
      stop();
    } else if (room.state === 'connected') {
      sync();
    }
    // Во время восстановления соединения захват вкладки продолжается.
  };
  const timer = setInterval(refresh, 1000);
  refresh();
  return () => clearInterval(timer);
}
