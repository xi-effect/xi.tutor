import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron';
import { isTrustedRendererUrl } from '../security';

export { asBoolean, asNumber, asRecord, asString } from './coerce';

export function assertTrustedSender(
  event: IpcMainInvokeEvent | IpcMainEvent,
  channel: string,
): void {
  const url = event.senderFrame?.url ?? event.sender.getURL();
  if (!isTrustedRendererUrl(url)) {
    throw new Error(`[xi.electron] blocked IPC ${channel} from ${url || 'unknown'}`);
  }
}
