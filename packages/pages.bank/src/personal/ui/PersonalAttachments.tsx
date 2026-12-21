import { useState } from 'react';
import { Button } from '@xipkg/button';
import { Close, File, Plus } from '@xipkg/icons';
import { Modal, ModalContent, ModalTitle } from '@xipkg/modal';
import { cn } from '@xipkg/utils';
import {
  ModalCloseIcon,
  getAppLanguage,
  modalBodyClass,
  modalContentClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { collectDroppedFiles } from 'common.services';
import { formatBytes } from 'common.subscription';
import { useTranslation } from 'react-i18next';
import { isImageAttachment } from '../model/files';
import type { PersonalAttachment } from '../model/types';

type PersonalAttachmentsProps = {
  files: PersonalAttachment[];
  readOnly?: boolean;
  onRemove?: (id: string) => void;
  onAdd?: (files: File[]) => void;
  onDropFiles?: (files: File[]) => void;
  compact?: boolean;
};

export const PersonalAttachments = ({
  files,
  readOnly = false,
  onRemove,
  onAdd,
  onDropFiles,
  compact = false,
}: PersonalAttachmentsProps) => {
  const { t } = useTranslation('mathBank');
  const [preview, setPreview] = useState<PersonalAttachment | null>(null);
  const [dragging, setDragging] = useState(false);
  const images = files.filter(isImageAttachment);
  const others = files.filter((file) => !isImageAttachment(file));
  const locale = getAppLanguage() === 'en' ? 'en-US' : 'ru-RU';

  if (readOnly && files.length === 0) {
    return null;
  }

  return (
    <div
      className="flex flex-col gap-3"
      onDragEnter={(event) => {
        if (readOnly || !onDropFiles) {
          return;
        }
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (readOnly || !onDropFiles) {
          return;
        }
        event.preventDefault();
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDragging(false);
        }
      }}
      onDrop={(event) => {
        if (readOnly || !onDropFiles) {
          return;
        }
        event.preventDefault();
        setDragging(false);
        onDropFiles(collectDroppedFiles(event.dataTransfer));
      }}
    >
      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {images.map((file) => (
            <div key={file.id} className="group relative overflow-hidden rounded-xl">
              <button
                type="button"
                className="bg-background-subtle block w-full cursor-zoom-in"
                onClick={() => setPreview(file)}
              >
                <img src={file.dataUrl} alt={file.name} className="h-36 w-full object-cover" />
              </button>
              {onRemove ? (
                <Button
                  type="button"
                  variant="none"
                  size="icon"
                  className="bg-background-surface/90 absolute top-2 right-2 size-7 rounded-lg p-0"
                  aria-label={t('personal.files.remove')}
                  onClick={() => onRemove(file.id)}
                >
                  <Close className="fill-icon-secondary size-4" />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {others.map((file) => (
        <div
          key={file.id}
          className="bg-background-subtle flex items-center gap-3 rounded-xl px-3 py-2"
        >
          <File className="fill-icon-primary size-5 shrink-0" />
          <a
            href={file.dataUrl}
            download={file.name}
            className="text-s-base text-text-primary min-w-0 flex-1 truncate font-medium"
            onClick={(event) => event.stopPropagation()}
          >
            {file.name}
          </a>
          <span className="text-xs-base text-text-secondary shrink-0">
            {formatBytes(file.size, locale)}
          </span>
          {onRemove ? (
            <Button
              type="button"
              variant="none"
              size="icon"
              className="size-7 rounded-lg p-0"
              aria-label={t('personal.files.remove')}
              onClick={() => onRemove(file.id)}
            >
              <Close className="fill-icon-secondary size-4" />
            </Button>
          ) : null}
        </div>
      ))}

      {onAdd ? (
        <label
          className={cn(
            'text-s-base text-text-secondary hover:bg-background-subtle flex cursor-pointer items-center gap-2',
            compact
              ? 'h-8 w-fit rounded-lg px-1'
              : 'h-11 justify-center rounded-xl border border-dashed px-3',
            !compact &&
              (dragging
                ? 'border-border-focus bg-status-info-background'
                : 'border-border-default'),
            compact && dragging && 'bg-status-info-background',
          )}
        >
          <Plus className="fill-icon-secondary size-4" />
          {t('personal.files.add')}
          <input
            type="file"
            multiple
            className="hidden"
            onChange={(event) => {
              onAdd(Array.from(event.target.files ?? []));
              event.target.value = '';
            }}
          />
        </label>
      ) : null}

      <Modal open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <ModalContent
          className={cn(modalContentClass, 'w-[min(960px,calc(100vw-32px))] max-w-[960px]')}
        >
          <div className={modalBodyClass}>
            <div className={modalHeaderRowClass}>
              <ModalTitle className={cn(modalTitleClass, 'truncate')}>{preview?.name}</ModalTitle>
              <ModalCloseIcon onClick={() => setPreview(null)} aria-label={t('task.close')} />
            </div>
            {preview ? (
              <img
                src={preview.dataUrl}
                alt={preview.name}
                className="max-h-[70dvh] w-full object-contain"
              />
            ) : null}
          </div>
        </ModalContent>
      </Modal>
    </div>
  );
};
