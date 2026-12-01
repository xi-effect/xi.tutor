import type { AudioTimecode } from '../AudioShape';
import type { DrRichText } from '@ibodr/draw';
import { AudioTimecodeRow } from './AudioTimecodeRow';

type AudioTimecodesListProps = {
  timecodes: AudioTimecode[];
  isTutor: boolean;
  canSeekTimecodes: boolean;
  isInteractive: boolean;
  onSeek: (time: number) => void;
  onLabelChange: (tcId: string, label: DrRichText) => void;
  onToggleVisibility: (tcId: string) => void;
  onRemove: (tcId: string) => void;
};

export function AudioTimecodesList({
  timecodes,
  isTutor,
  canSeekTimecodes,
  isInteractive,
  onSeek,
  onLabelChange,
  onToggleVisibility,
  onRemove,
}: AudioTimecodesListProps) {
  if (timecodes.length === 0) return null;

  return (
    <div
      className="border-border-default flex min-h-0 flex-1 flex-col border-t"
      style={{ pointerEvents: 'none' }}
    >
      {timecodes.map((tc) => (
        <AudioTimecodeRow
          key={tc.id}
          timecode={tc}
          isTutor={isTutor}
          canSeek={canSeekTimecodes}
          isInteractive={isInteractive}
          onSeek={onSeek}
          onLabelChange={onLabelChange}
          onToggleVisibility={onToggleVisibility}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}
