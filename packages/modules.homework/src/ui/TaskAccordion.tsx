import type { ComponentType, ReactNode } from 'react';
import { ChevronSmallBottom, type IconProps } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { AnimatePresence, motion, type Transition } from 'motion/react';

const accordionTransition: Transition = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
};

type TaskAccordionProps = {
  title: string;
  icon: ComponentType<IconProps>;
  open: boolean;
  onToggle: () => void;
  umamiEvent?: string;
  variant?: 'card' | 'plain';
  keepMounted?: boolean;
  showIcon?: boolean;
  chevronPosition?: 'left' | 'right';
  trailing?: ReactNode;
  hoverable?: boolean;
  iconSize?: 'default' | 'lg';
  className?: string;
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
  chevronPosition = 'right',
  trailing,
  hoverable = false,
  iconSize = 'default',
  className,
  children,
}: TaskAccordionProps) => {
  const plain = variant === 'plain';
  const chevronLeft = chevronPosition === 'left';
  const largeIcon = !plain && iconSize === 'lg';

  const chevron = (
    <motion.span
      className="flex size-8 shrink-0 items-center justify-center"
      animate={{ rotate: open ? 180 : 0 }}
      transition={accordionTransition}
    >
      <ChevronSmallBottom className="fill-icon-secondary size-5" />
    </motion.span>
  );

  const content = <div className={plain ? 'pt-1 pb-2' : 'px-3 pb-3'}>{children}</div>;

  return (
    <div
      className={cn(
        'shrink-0 overflow-hidden transition-colors',
        plain ? 'rounded-none' : 'rounded-2xl border',
        hoverable && 'hover:bg-background-surface',
        !plain && (open ? 'border-border-focus' : 'border-border-default'),
        className,
      )}
    >
      <div className={cn('flex items-center gap-2', plain ? 'py-2' : 'px-3 py-3')}>
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-transparent text-left"
          onClick={onToggle}
          aria-expanded={open}
          data-umami-event={umamiEvent}
        >
          {chevronLeft ? chevron : null}
          {showIcon ? (
            <span
              className={cn(
                'flex shrink-0 items-center justify-center',
                plain
                  ? 'size-8 rounded-lg'
                  : largeIcon
                    ? 'bg-status-info-background size-11 rounded-xl'
                    : 'bg-status-info-background size-9 rounded-[10px]',
              )}
            >
              <Icon className={cn('fill-icon-brand', largeIcon ? 'size-6' : 'size-5')} />
            </span>
          ) : null}
          <span className="text-m-base text-text-primary min-w-0 flex-1 font-medium">{title}</span>
        </button>
        {trailing ? (
          <div
            className="shrink-0"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            {trailing}
          </div>
        ) : null}
        {chevronLeft ? null : (
          <button
            type="button"
            className="flex size-8 shrink-0 items-center justify-center bg-transparent"
            onClick={onToggle}
            aria-label={title}
          >
            {chevron}
          </button>
        )}
      </div>
      {keepMounted ? (
        <motion.div
          initial={false}
          animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
          transition={accordionTransition}
          className="overflow-hidden"
          aria-hidden={!open}
          inert={!open}
        >
          {content}
        </motion.div>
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
              {content}
            </motion.div>
          ) : null}
        </AnimatePresence>
      )}
    </div>
  );
};
