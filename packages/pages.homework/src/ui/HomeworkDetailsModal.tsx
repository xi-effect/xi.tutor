import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Modal, ModalContent, ModalTitle } from '@xipkg/modal';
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
import { buildAssignmentView } from '../model';
import type { HomeworkItem } from '../types';
import { StatusLabel } from './labels';
import { cleanupBodyScrollLock } from './modalLock';

type HomeworkDetailsModalProps = {
  item: HomeworkItem;
  open: boolean;
  onClose: () => void;
  onEdit?: () => void;
};

export const HomeworkDetailsModal = ({
  item,
  open,
  onClose,
  onEdit,
}: HomeworkDetailsModalProps) => {
  const { t } = useTranslation('homework');
  const view = item.kind === 'assignment' ? buildAssignmentView(item) : null;
  const description = item.description.trim();

  useEffect(() => cleanupBodyScrollLock, []);

  const handleClose = () => {
    onClose();
    cleanupBodyScrollLock();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) handleClose();
      }}
    >
      <ModalContent
        className={modalContentClass}
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          cleanupBodyScrollLock();
        }}
      >
        <div className={modalBodyClass}>
          <div className={modalHeaderRowClass}>
            <ModalTitle className={modalTitleClass}>
              {item.title.trim() || t('draftTitle')}
            </ModalTitle>
            <ModalCloseIcon onClick={handleClose} />
          </div>

          {view ? <StatusLabel kind="assignment" status={view.status} /> : null}

          {description ? (
            <p className="text-m-base text-text-secondary m-0 leading-5 break-words">
              {description}
            </p>
          ) : null}

          {view && view.groups.some((group) => group.students.length > 0) ? (
            <div className="flex flex-col gap-2">
              <p className="text-s-base text-text-primary m-0 font-medium">
                {t('details.students')}
              </p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {view.groups.flatMap((group) =>
                  group.students.map((student) => (
                    <li key={student.studentId} className="flex items-center justify-between gap-3">
                      <span className="text-s-base text-text-primary truncate">
                        {student.studentName}
                      </span>
                      <StatusLabel kind="student" status={student.status} />
                    </li>
                  )),
                )}
              </ul>
            </div>
          ) : null}

          <div className={modalFooterClass}>
            <Button
              type="button"
              variant="none"
              size="m"
              className={modalCancelButtonClass}
              onClick={handleClose}
            >
              {t('details.close')}
            </Button>
            {onEdit ? (
              <Button
                type="button"
                variant="primary"
                size="m"
                className={modalConfirmButtonClass}
                onClick={onEdit}
                data-umami-event="homework-details-edit"
              >
                {t('details.edit')}
              </Button>
            ) : null}
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
};
