import { useRef, useState } from 'react';
import { Button } from '@xipkg/button';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { resolveCoverBackground } from '../../../note/coverLibrary';
import type { NoteCover } from '../../../note/types';
import { useProtectedImage } from '../../../hooks/useProtectedImage';
import { useYjsContext } from '../../../hooks/useYjsContext';

type NoteCoverViewProps = {
  cover: NoteCover;
  editable?: boolean;
  onChange?: (cover: NoteCover) => void;
  onReplace?: () => void;
  onRemove?: () => void;
};

export const NoteCoverView = ({
  cover,
  editable = false,
  onChange,
  onReplace,
  onRemove,
}: NoteCoverViewProps) => {
  const { t } = useTranslation('editor');
  const { storageToken } = useYjsContext();
  const resolved = resolveCoverBackground(cover);
  const protectedSrc = useProtectedImage(resolved.imageUrl ?? '', storageToken);
  const imageUrl = resolved.imageUrl
    ? resolved.imageUrl.startsWith('data:')
      ? resolved.imageUrl
      : protectedSrc
    : undefined;
  const [repositioning, setRepositioning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startY: number; startPosition: number } | null>(null);
  const initialPositionRef = useRef(cover.position ?? 50);

  if (!resolved.background && !resolved.imageUrl) {
    return null;
  }

  const position = Math.min(100, Math.max(0, cover.position ?? 50));

  const startReposition = () => {
    initialPositionRef.current = position;
    setRepositioning(true);
  };

  const stopDragging = () => {
    dragRef.current = null;
    setDragging(false);
  };

  return (
    <div
      className={cn(
        'group/cover relative h-[30vh] min-h-40 w-full touch-none overflow-hidden select-none',
        repositioning && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
      )}
      data-editor-ignore=""
      aria-label={repositioning ? t('cover.repositionHint') : undefined}
      onPointerDown={(event) => {
        if (!repositioning || !imageUrl) {
          return;
        }
        if (event.target instanceof HTMLElement && event.target.closest('button')) {
          return;
        }
        dragRef.current = { startY: event.clientY, startPosition: position };
        setDragging(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!repositioning || !dragRef.current || !onChange) {
          return;
        }
        const delta =
          ((event.clientY - dragRef.current.startY) / event.currentTarget.clientHeight) * 100;
        onChange({
          ...cover,
          position: Math.min(100, Math.max(0, dragRef.current.startPosition - delta)),
        });
      }}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onLostPointerCapture={stopDragging}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          draggable={false}
          className="pointer-events-none h-full w-full object-cover"
          style={{ objectPosition: `center ${position}%` }}
        />
      ) : (
        <div className="h-full w-full" style={{ background: resolved.background }} />
      )}

      {repositioning ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
          <p className="rounded-md bg-black/60 px-3 py-1 text-sm text-white">
            {t('cover.repositionHint')}
          </p>
        </div>
      ) : null}

      {editable ? (
        <div
          className={cn(
            'absolute top-16 right-3 z-10 flex gap-2 transition-opacity',
            repositioning ? 'opacity-100' : 'opacity-0 group-hover/cover:opacity-100',
          )}
        >
          {repositioning ? (
            <>
              <Button
                type="button"
                size="s"
                variant="secondary"
                onClick={() => setRepositioning(false)}
              >
                {t('cover.savePosition')}
              </Button>
              <Button
                type="button"
                size="s"
                variant="secondary"
                onClick={() => {
                  onChange?.({ ...cover, position: initialPositionRef.current });
                  setRepositioning(false);
                }}
              >
                {t('cover.cancel')}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" size="s" variant="secondary" onClick={onReplace}>
                {t('cover.change')}
              </Button>
              {imageUrl ? (
                <Button type="button" size="s" variant="secondary" onClick={startReposition}>
                  {t('cover.reposition')}
                </Button>
              ) : null}
              <Button type="button" size="s" variant="secondary" onClick={onRemove}>
                {t('cover.remove')}
              </Button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
};
