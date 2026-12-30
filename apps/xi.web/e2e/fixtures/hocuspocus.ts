import type { Page, WebSocketRoute } from '@playwright/test';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import { BOARD_SOCKET } from './board';

/** Номера сообщений из @hocuspocus/provider. */
const MESSAGE = { sync: 0, awareness: 1, auth: 2, syncStatus: 8, ping: 9, pong: 10 } as const;
const AUTHENTICATED = 2;

type Scope = 'read-write' | 'readonly';

/** Сервер совместной доски в памяти теста: один документ на все подключённые страницы. */
export function createHocuspocusServer() {
  const doc = new Y.Doc();
  const sockets = new Map<WebSocketRoute, string>();

  const send = (
    socket: WebSocketRoute,
    name: string,
    type: number,
    write: (encoder: encoding.Encoder) => void,
  ) => {
    const encoder = encoding.createEncoder();
    encoding.writeVarString(encoder, name);
    encoding.writeVarUint(encoder, type);
    write(encoder);
    socket.send(Buffer.from(encoding.toUint8Array(encoder)));
  };

  doc.on('update', (update: Uint8Array, origin: unknown) => {
    for (const [socket, name] of sockets) {
      if (socket === origin) continue;
      send(socket, name, MESSAGE.sync, (encoder) => syncProtocol.writeUpdate(encoder, update));
    }
  });

  const handleMessage = (socket: WebSocketRoute, scope: Scope, data: Uint8Array) => {
    const decoder = decoding.createDecoder(data);
    const name = decoding.readVarString(decoder);
    const type = decoding.readVarUint(decoder);

    if (type === MESSAGE.auth) {
      sockets.set(socket, name);
      send(socket, name, MESSAGE.auth, (encoder) => {
        encoding.writeVarUint(encoder, AUTHENTICATED);
        encoding.writeVarString(encoder, scope);
      });
      return;
    }
    if (type === MESSAGE.awareness) {
      for (const other of sockets.keys()) if (other !== socket) other.send(Buffer.from(data));
      return;
    }
    if (type === MESSAGE.ping) {
      send(socket, name, MESSAGE.pong, () => {});
      return;
    }
    if (type !== MESSAGE.sync) return;

    const reply = encoding.createEncoder();
    const syncType = syncProtocol.readSyncMessage(decoder, reply, doc, socket);
    if (encoding.length(reply) > 0) {
      send(socket, name, MESSAGE.sync, (encoder) =>
        encoding.writeUint8Array(encoder, encoding.toUint8Array(reply)),
      );
    }
    if (syncType === syncProtocol.messageYjsSyncStep1) {
      send(socket, name, MESSAGE.sync, (encoder) => syncProtocol.writeSyncStep1(encoder, doc));
    } else {
      send(socket, name, MESSAGE.syncStatus, (encoder) => encoding.writeVarUint(encoder, 1));
    }
  };

  return {
    doc,
    connect: (page: Page, scope: Scope = 'read-write') =>
      page.routeWebSocket(BOARD_SOCKET, (socket) => {
        // На api живут уведомления, доске они не нужны
        if (!new URL(socket.url()).hostname.startsWith('hocus')) {
          void socket.close();
          return;
        }
        socket.onMessage((message) => {
          handleMessage(socket, scope, new Uint8Array(Buffer.from(message as Buffer)));
        });
        socket.onClose(() => sockets.delete(socket));
      }),
  };
}
