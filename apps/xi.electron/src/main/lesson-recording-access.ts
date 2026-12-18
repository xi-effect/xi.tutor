import type { IpcMainInvokeEvent, WebContents } from 'electron';

export type RecordingAccess = {
  writerId: number;
  mainId: number;
};

function isMainFrame(event: IpcMainInvokeEvent): boolean {
  return Boolean(event.senderFrame && event.senderFrame === event.sender.mainFrame);
}

export function canOpenRecording(
  event: IpcMainInvokeEvent,
  main: WebContents,
  writer: WebContents,
): boolean {
  return isMainFrame(event) && (event.sender === main || event.sender === writer);
}

export function canWriteRecording(event: IpcMainInvokeEvent, access: RecordingAccess): boolean {
  return isMainFrame(event) && event.sender.id === access.writerId;
}

export function canRevealRecording(
  event: IpcMainInvokeEvent,
  main: WebContents | undefined,
  access: RecordingAccess,
): boolean {
  return isMainFrame(event) && event.sender === main && main.id === access.mainId;
}

export function canReportRecording(
  event: IpcMainInvokeEvent,
  main: WebContents | undefined,
  access: RecordingAccess,
): boolean {
  return canWriteRecording(event, access) && main?.id === access.mainId;
}
