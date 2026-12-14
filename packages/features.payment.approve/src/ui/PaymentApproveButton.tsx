import { Button } from '@xipkg/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@xipkg/tooltip';
import { cn } from '@xipkg/utils';
import { usePaymentReceiverConfirmation } from 'common.services';
import { useTranslation } from 'react-i18next';
import { PaymentApproveButtonPropsT } from '../types';
import { PaymentApproveButtonContent } from './PaymentApproveButtonContent';

export const PaymentApproveButton = ({
  type = 'default',
  status,
  onApprovePayment,
  isTutor = false,
  id,
  classroomId,
  total,
  disabled = false,
}: PaymentApproveButtonPropsT) => {
  const { t } = useTranslation('paymentApprove');
  const { mutate: receiverConfirmationMutation, isPending } = usePaymentReceiverConfirmation({
    classroomId: classroomId?.toString(),
  });

  if (status === 'wf_sender_confirmation')
    return (
      <div className="flex flex-row items-center justify-between gap-4">
        <Tooltip delayDuration={1000}>
          <TooltipTrigger asChild>
            <span className={cn('inline-flex flex-1', disabled && 'cursor-not-allowed')}>
              <Button
                type="button"
                variant="none"
                size="s"
                className={cn(
                  'bg-background-page text-text-secondary hover:bg-background-subtle/80 flex-1 rounded-lg',
                  disabled && 'hover:bg-background-page cursor-not-allowed opacity-50',
                )}
                onClick={onApprovePayment}
                disabled={disabled}
                data-umami-event="payment-approve-sender"
                data-umami-event-role={isTutor ? 'tutor' : 'student'}
              >
                <PaymentApproveButtonContent type={type} />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="right" align="center" className="z-99999!">
            {disabled
              ? t('tooltips.inactiveClassroom')
              : isTutor
                ? t('tooltips.tutorSender')
                : t('tooltips.studentSender')}
          </TooltipContent>
        </Tooltip>
      </div>
    );

  if (status === 'wf_receiver_confirmation' && isTutor)
    return (
      <div className="flex flex-row items-center justify-between gap-4">
        <Tooltip delayDuration={1000}>
          <TooltipTrigger asChild>
            <span className={cn('inline-flex flex-1', disabled && 'cursor-not-allowed')}>
              <Button
                type="button"
                variant="none"
                size="s"
                className={cn(
                  'bg-status-info-background hover:bg-status-info-background/80 flex-1 rounded-lg',
                  disabled && 'hover:bg-status-info-background cursor-not-allowed opacity-50',
                )}
                onClick={() =>
                  receiverConfirmationMutation({
                    invoiceId: id?.toString() ?? '',
                    revenue: total,
                  })
                }
                loading={isPending}
                disabled={disabled || isPending}
                data-umami-event="payment-approve-receiver"
              >
                <PaymentApproveButtonContent type={type} />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="right" align="center" className="z-99999!">
            {disabled ? t('tooltips.inactiveClassroom') : t('tooltips.receiver')}
          </TooltipContent>
        </Tooltip>
      </div>
    );

  return null;
};
