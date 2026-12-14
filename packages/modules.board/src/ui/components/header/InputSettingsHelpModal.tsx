import { Button } from '@xipkg/button';
import { Modal, ModalBody, ModalContent, ModalDescription, ModalTitle } from '@xipkg/modal';
import {
  ModalCloseIcon,
  modalBodyClass,
  modalCancelButtonClass,
  modalContentClass,
  modalDescriptionClass,
  modalFooterClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { useTranslation } from 'react-i18next';

export type InputSettingsHelpTopic = 'pointerDevice' | 'inputMode';

export function InputSettingsHelpModal({
  open,
  topic,
  onOpenChange,
}: {
  open: boolean;
  topic: InputSettingsHelpTopic | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation('board');
  if (!topic) return null;

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent className={modalContentClass}>
        <ModalBody className={modalBodyClass}>
          <div className={modalHeaderRowClass}>
            <ModalTitle className={modalTitleClass}>{t(`settingsHelp.${topic}.title`)}</ModalTitle>
            <ModalCloseIcon onClick={() => onOpenChange(false)} />
          </div>

          <div className="flex max-w-[38rem] flex-col gap-5">
            <ModalDescription className={modalDescriptionClass}>
              {t(`settingsHelp.${topic}.intro`)}
            </ModalDescription>

            <ul className="text-text-secondary flex list-disc flex-col gap-3 pl-5 text-left text-sm leading-6">
              <li>{t(`settingsHelp.${topic}.point1`)}</li>
              <li>{t(`settingsHelp.${topic}.point2`)}</li>
              <li>{t(`settingsHelp.${topic}.point3`)}</li>
            </ul>
          </div>

          <div className={modalFooterClass}>
            <Button
              type="button"
              variant="none"
              size="m"
              className={modalCancelButtonClass}
              onClick={() => onOpenChange(false)}
            >
              {t('settingsHelp.close')}
            </Button>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
