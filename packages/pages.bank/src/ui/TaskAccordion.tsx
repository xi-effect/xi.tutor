import type { ReactNode } from 'react';
import { ChevronSmallBottom, type IconProps } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { AnimatePresence, motion, type Transition } from 'motion/react';

const accordionTransition: Transition = {
  duration: 0.22,
  ease: [0.22, 1, 0.36, 1],
};

type TaskAccordionProps = {
  title: string;
  icon: (props: IconProps) => ReactNode;
  open: boolean;
  onToggle: () => void;
  umamiEvent?: string;
  variant?: 'card' | 'plain';
  keepMounted?: boolean;
  showIcon?: boolean;
  trailing?: ReactNode;
  children: ReactNode;
};

export const TaskAccordion = ({
  title,
  icon: Icon,
  open,
  onToggle,
  umamiEvent,
  variant = 'card',
  keepMounted = false,
  showIcon = true,
  trailing,
  children,
}: TaskAccordionProps) => {
  const plain = variant === 'plain';

  return (
    <div
      className={cn(
        'shrink-0 overflow-hidden transition-colors',
        plain ? 'rounded-none' : 'rounded-2xl border',
        !plain && (open ? 'border-border-focus' : 'border-border-default'),
      )}
    >
      <div className={cn('flex items-center gap-2', plain ? 'py-2' : 'px-3 py-3')}>
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-3 bg-transparent text-left"
          onClick={onToggle}
          aria-expanded={open}
          data-umami-event={umamiEvent}
        >
          {showIcon ? (
            <span
              className={cn(
                'flex shrink-0 items-center justify-center',
                plain ? 'size-8 rounded-lg' : 'bg-status-info-background size-9 rounded-[10px]',
              )}
            >
              <Icon className="fill-icon-brand size-5" />
            </span>
          ) : null}
          <span className="text-m-base text-text-primary min-w-0 flex-1 font-medium">{title}</span>
        </button>
        {trailing ? <div className="shrink-0">{trailing}</div> : null}
        <button
          type="button"
          className="flex size-7 shrink-0 items-center justify-center bg-transparent"
          onClick={onToggle}
          aria-label={title}
        >
          <motion.span
            className="flex size-7 items-center justify-center"
            animate={{ rotate: open ? 180 : 0 }}
            transition={accordionTransition}
          >
            <ChevronSmallBottom className="fill-icon-secondary size-4" />
          </motion.span>
        </button>
      </div>
      {keepMounted ? (
        <div className={cn(!open && 'hidden')} hidden={!open}>
          <div className={plain ? 'pt-1 pb-2' : 'px-4 pb-3'}>{children}</div>
        </div>
      ) : (
        <AnimatePresence initial={false}>
          {open ? (
            <motion.div
              key="content"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={accordionTransition}
              className="overflow-hidden"
            >
              <div className={plain ? 'pt-1 pb-2' : 'px-4 pb-3'}>{children}</div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      )}
    </div>
  );
};
