import { Button } from '@xipkg/button';
import { Modal, ModalContent, ModalDescription, ModalTitle } from '@xipkg/modal';
import {
  modalContentClass,
  modalDescriptionClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { useTranslation } from 'react-i18next';
import { getShortcutAction } from '../catalog';
import type { ShortcutConflict } from '../types';
import { ShortcutLabel } from './ShortcutLabel';

export function ShortcutConflictDialog({
  conflicts,
  onChooseAnother,
  onReassign,
}: {
  conflicts: ShortcutConflict[];
  onChooseAnother: () => void;
  onReassign: () => void;
}) {
  const { t } = useTranslation('shortcuts');

  return (
    <Modal open={conflicts.length > 0} onOpenChange={(next) => !next && onChooseAnother()}>
      <ModalContent className={modalContentClass} data-shortcut-ignore="">
        <div className="flex flex-col gap-4 p-6">
          <div className={modalHeaderRowClass}>
            <ModalTitle className={modalTitleClass}>{t('conflict.title')}</ModalTitle>
          </div>
          <ModalDescription className={modalDescriptionClass}>
            {conflicts.length === 1
              ? t('conflict.description', { action: conflictTitle(conflicts[0]?.actionId, t) })
              : t('conflict.descriptionMany')}
          </ModalDescription>
          <div className="flex flex-col gap-3">
            {conflicts.map((conflict) => {
              const action = getShortcutAction(conflict.actionId);
              return (
                <div key={`${conflict.actionId}-${conflict.kind}`} className="flex flex-col gap-1">
                  <span className="text-text-primary text-sm">
                    {conflictTitle(conflict.actionId, t)}
                  </span>
                  {action ? (
                    <span className="text-text-secondary text-xs">
                      {t(`categories.${action.category}`)}
                    </span>
                  ) : null}
                  <ShortcutLabel bindings={[conflict.binding]} />
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="none" size="m" onClick={onChooseAnother}>
              {t('conflict.chooseAnother')}
            </Button>
            <Button type="button" variant="primary" size="m" onClick={onReassign}>
              {t('conflict.reassign')}
            </Button>
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}

function conflictTitle(actionId: string | undefined, translate: (key: string) => string): string {
  const action = actionId ? getShortcutAction(actionId) : undefined;
  return action ? translate(action.titleKey) : (actionId ?? '');
}
