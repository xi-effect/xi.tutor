import { useEffect, useId, useMemo, useState } from 'react';
import { Button } from '@xipkg/button';
import { Input } from '@xipkg/input';
import { Modal, ModalContent, ModalTitle } from '@xipkg/modal';
import { cn } from '@xipkg/utils';
import {
  DEFAULT_TAG_COLOR,
  TAG_COLORS,
  TAG_NAME_MAX_LENGTH,
  type TagColor,
  type TagSchema,
} from 'common.api';
import {
  ModalCloseIcon,
  modalBodyClass,
  modalCancelButtonClass,
  modalConfirmButtonClass,
  modalContentClass,
  modalFooterClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { LIBRARY_TAG_COLORS } from 'features.tags';
import { useTranslation } from 'react-i18next';
import type { PersonalTagCreateResult } from '../model/types';

type PersonalTagFormModalProps = {
  open: boolean;
  tags: TagSchema[];
  onOpenChange: (open: boolean) => void;
  onCreate: (name: string, color: TagColor) => Promise<PersonalTagCreateResult>;
};

const isTagColor = (value: string): value is TagColor =>
  (TAG_COLORS as readonly string[]).includes(value);

export const PersonalTagFormModal = ({
  open,
  tags,
  onOpenChange,
  onCreate,
}: PersonalTagFormModalProps) => {
  const { t } = useTranslation('mathBank');
  const nameId = useId();
  const colorGroupId = useId();
  const [name, setName] = useState('');
  const [color, setColor] = useState<TagColor>(DEFAULT_TAG_COLOR);
  const [error, setError] = useState<'empty' | 'tooLong' | 'duplicate' | 'limit' | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setName('');
    setColor(DEFAULT_TAG_COLOR);
    setError(null);
  }, [open]);

  const trimmed = name.trim();
  const duplicate = useMemo(() => tags.some((tag) => tag.name.trim() === trimmed), [tags, trimmed]);

  const submit = async () => {
    if (!trimmed) {
      setError('empty');
      return;
    }
    if (name.length > TAG_NAME_MAX_LENGTH) {
      setError('tooLong');
      return;
    }
    if (duplicate) {
      setError('duplicate');
      return;
    }
    setPending(true);
    const result = await onCreate(trimmed, color);
    setPending(false);
    if (result.ok) {
      onOpenChange(false);
      return;
    }
    if (result.reason === 'failed') {
      return;
    }
    setError(result.reason);
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent className={modalContentClass} aria-describedby={undefined}>
        <form
          className={modalBodyClass}
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className={modalHeaderRowClass}>
            <ModalTitle className={modalTitleClass}>{t('personal.tags.createTitle')}</ModalTitle>
            <ModalCloseIcon onClick={() => onOpenChange(false)} aria-label={t('task.close')} />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-text-secondary text-xs leading-4" htmlFor={nameId}>
              {t('personal.tags.name')}
            </label>
            <Input
              id={nameId}
              variant="m"
              autoComplete="off"
              value={name}
              error={Boolean(error)}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
            />
            <p className="text-text-danger min-h-4 text-xs leading-4">
              {error === 'tooLong'
                ? t('personal.tags.tooLong', { max: TAG_NAME_MAX_LENGTH })
                : error === 'duplicate'
                  ? t('personal.tags.duplicate')
                  : error === 'limit'
                    ? t('personal.tags.limit')
                    : error === 'empty'
                      ? t('personal.tags.emptyName')
                      : null}
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-text-secondary text-xs leading-4" id={colorGroupId}>
              {t('personal.tags.color')}
            </p>
            <div role="radiogroup" aria-labelledby={colorGroupId} className="flex flex-wrap gap-3">
              {LIBRARY_TAG_COLORS.map((option) => {
                const selected = color === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={option.id}
                    className={cn(
                      'flex size-8 cursor-pointer items-center justify-center rounded-full outline-offset-2',
                      selected && `outline-2 outline-solid ${option.ring}`,
                    )}
                    onClick={() => {
                      if (isTagColor(option.id)) {
                        setColor(option.id);
                      }
                    }}
                  >
                    <span className={cn('size-6 rounded-full', option.dot)} />
                  </button>
                );
              })}
            </div>
          </div>
          <div className={modalFooterClass}>
            <Button
              type="button"
              variant="none"
              size="m"
              className={modalCancelButtonClass}
              onClick={() => onOpenChange(false)}
            >
              {t('personal.form.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="m"
              className={modalConfirmButtonClass}
              disabled={pending || !trimmed || duplicate || name.length > TAG_NAME_MAX_LENGTH}
            >
              {t('personal.tags.create')}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
};
