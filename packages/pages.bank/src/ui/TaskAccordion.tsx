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
  children: ReactNode;
};

export const TaskAccordion = ({
  title,
  icon: Icon,
  open,
  onToggle,
  umamiEvent,
  children,
}: TaskAccordionProps) => (
  <div
    className={cn(
      'shrink-0 overflow-hidden rounded-2xl border transition-colors',
      open ? 'border-border-focus' : 'border-border-default',
    )}
  >
    <button
      type="button"
      className="flex w-full items-center gap-3 bg-transparent px-3 py-3 text-left"
      onClick={onToggle}
      aria-expanded={open}
      data-umami-event={umamiEvent}
    >
      <span className="bg-status-info-background flex size-9 shrink-0 items-center justify-center rounded-[10px]">
        <Icon className="fill-icon-brand size-5" />
      </span>
      <span className="text-m-base text-text-primary min-w-0 flex-1 font-medium">{title}</span>
      <motion.span
        className="flex size-7 shrink-0 items-center justify-center"
        animate={{ rotate: open ? 180 : 0 }}
        transition={accordionTransition}
      >
        <ChevronSmallBottom className="fill-icon-secondary size-4" />
      </motion.span>
    </button>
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
          <div className="px-4 pb-3">{children}</div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  </div>
);
