import { isElectronMainSurface, isElectronConferenceSurface } from 'common.platform';
import {
  ElectronConferenceRecording,
  ElectronMainCallRecording,
  ElectronMainRecordingControls,
} from './ElectronLessonRecording';
import { WebLessonRecording } from './BrowserLessonRecording';

export function LessonRecordingHost() {
  if (isElectronConferenceSurface()) return <ElectronConferenceRecording />;
  if (isElectronMainSurface()) {
    return (
      <>
        <ElectronMainCallRecording />
        <ElectronMainRecordingControls />
      </>
    );
  }
  return <WebLessonRecording />;
}
