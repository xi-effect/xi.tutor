import { Button } from '@xipkg/button';
import { Trash, Eyeon, Eyeoff } from '@xipkg/icons';
import type { DrRichText } from '@ibodr/draw';
import { TIMECODE_ROW_HEIGHT } from '../AudioShape';
import { stopEvent } from '../constants';
import { formatTime } from '../utils';
import type { AudioTimecode } from '../AudioShape';
import { RichTimecodeLabel } from './RichTimecodeLabel';
import { useTranslation } from 'react-i18next';

type AudioTimecodeRowProps = {
  timecode: AudioTimecode;
  isTutor: boolean;
  canSeek: boolean;
  isInteractive: boolean;
  onSeek: (time: number) => void;
  onLabelChange: (tcId: string, label: DrRichText) => void;
  onToggleVisibility: (tcId: string) => void;
  onRemove: (tcId: string) => void;
};

export function AudioTimecodeRow({
  timecode: tc,
  isTutor,
  canSeek,
  isInteractive,
  onSeek,
  onLabelChange,
  onToggleVisibility,
  onRemove,
}: AudioTimecodeRowProps) {
  const { t } = useTranslation('board');
  return (
    <div
      className="border-border-default group flex min-h-0 flex-1 items-start gap-0 p-1"
      style={{
        fontSize: 10,
        minHeight: TIMECODE_ROW_HEIGHT,
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      data-audio-control=""
    >
      <Button
        type="button"
        variant="none"
        disabled={!canSeek}
        title={!canSeek ? t('audio.tutorControls') : undefined}
        className="text-text-primary hover:text-text-link disabled:hover:text-text-primary flex h-full w-12 shrink-0 items-start justify-center rounded-md p-2 pt-1 font-medium tabular-nums disabled:cursor-default disabled:opacity-70"
        style={{ pointerEvents: isInteractive ? 'auto' : 'none', fontSize: 10 }}
        data-audio-control=""
        onPointerDown={
          isInteractive
            ? (e) => {
                stopEvent(e);
                if (e.button !== 0 || !canSeek) return;
                onSeek(tc.time);
              }
            : undefined
        }
      >
        {formatTime(tc.time)}
      </Button>

      <RichTimecodeLabel
        richText={tc.label}
        editable={(isTutor || !!tc.createdByStudent) && isInteractive}
        placeholder={t('audio.descriptionPlaceholder')}
        onChange={(richText) => onLabelChange(tc.id, richText)}
        className="text-text-primary h-full min-h-0 self-stretch"
      />

      {(isTutor || tc.createdByStudent) && (
        <div
          className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
          style={{ pointerEvents: isInteractive ? 'auto' : 'none' }}
          data-audio-control=""
          onPointerDown={isInteractive ? stopEvent : undefined}
          onClick={isInteractive ? stopEvent : undefined}
        >
          {isTutor && (
            <Button
              type="button"
              variant="none"
              className="hover:text-text-primary text-text-muted h-5 min-w-5 p-0"
              title={tc.visibleToAll ? t('audio.hideFromStudents') : t('audio.showToStudents')}
              onPointerDown={
                isInteractive
                  ? (e) => {
                      stopEvent(e);
                      if (e.button !== 0) return;
                      onToggleVisibility(tc.id);
                    }
                  : undefined
              }
            >
              {tc.visibleToAll ? (
                <Eyeon className="fill-icon-primary h-3 w-3" />
              ) : (
                <Eyeoff className="fill-icon-primary h-3 w-3" />
              )}
            </Button>
          )}
          <Button
            type="button"
            variant="none"
            className="group hover:text-text-danger text-text-muted h-5 min-w-5 p-0"
            title={tc.createdByStudent ? t('audio.delete') : undefined}
            onPointerDown={
              isInteractive
                ? (e) => {
                    stopEvent(e);
                    if (e.button !== 0) return;
                    onRemove(tc.id);
                  }
                : undefined
            }
          >
            <Trash className="fill-icon-primary group-hover:fill-icon-danger h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
}
