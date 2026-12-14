import type { ReactNode } from 'react';
import { Modal, ModalContent, ModalTitle } from '@xipkg/modal';
import { ModalCloseIcon, modalContentClass, modalHeaderRowClass, modalTitleClass } from 'common.ui';
import { cn } from '@xipkg/utils';

export function Sheet({
  title,
  subtitle,
  children,
  footer,
  close,
  wide = false,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <ModalContent
        aria-describedby={undefined}
        className={cn(
          modalContentClass,
          'text-text-primary flex max-h-[92dvh] !w-[calc(100%-24px)] flex-col gap-0',
          wide ? '!max-w-[780px]' : '!max-w-[600px]',
        )}
      >
        <div className="border-border-default shrink-0 border-b px-5 py-4 sm:px-6">
          <div className={modalHeaderRowClass}>
            <ModalTitle className={modalTitleClass}>{title}</ModalTitle>
            <ModalCloseIcon onClick={close} />
          </div>
          <p className="text-text-secondary mt-1 truncate text-sm" title={subtitle}>
            {subtitle}
          </p>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-4 text-sm sm:px-6">
          {children}
        </div>
        {footer && (
          <div className="border-border-default flex shrink-0 flex-wrap items-center justify-end gap-3 border-t px-5 py-4 text-sm sm:px-6">
            {footer}
          </div>
        )}
      </ModalContent>
    </Modal>
  );
}
