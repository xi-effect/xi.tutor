import { createRoot } from 'react-dom/client';
import type { RemoteInput } from 'common.platform';
import { SharerControl } from '../../../../packages/modules.calls/src/remoteControl/RemoteControlViewer';
import { RemoteControlViewerSession } from '../../../../packages/modules.calls/src/remoteControl/viewerSession';

export function mount(
  container: HTMLElement,
  trackId: string,
  record: (input: RemoteInput) => void,
) {
  const session = new RemoteControlViewerSession({
    now: () => performance.now(),
    localIdentity: () => 'student',
    publish(_host, message) {
      if (message.type === 'input') record(message.input);
    },
  });
  session.handleMessage('tutor', {
    type: 'state',
    available: true,
    controller: 'student',
    sid: 'lesson',
    paused: false,
  });
  const root = createRoot(container);
  root.render(
    <SharerControl
      mediaStreamTrackId={trackId}
      view={session.getSnapshot().tutor}
      hostIdentity="tutor"
      session={session}
      announced
      sharerName="Tutor"
      controllerName="Student"
      student
      onRequest={() => {}}
      onRelease={() => session.release('tutor')}
      emit={(input) => session.sendInput('tutor', input)}
      lossyBusy={() => false}
    />,
  );
  return () => root.unmount();
}
