import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Tooltip, TooltipTrigger } from '@xipkg/tooltip';
import { cn } from '@xipkg/utils';
import { CardTooltipContent } from 'common.ui';

type ClampTextProps = {
  text: string;
  lines?: 1 | 2;
  className?: string;
};

export const ClampText = ({ text, lines = 1, className }: ClampTextProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () => {
      const overflow =
        lines === 2
          ? element.scrollHeight > element.clientHeight + 1
          : element.scrollWidth > element.clientWidth + 1;
      setTruncated(overflow);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [lines, text]);

  const label = (
    <span
      ref={ref}
      className={cn('block min-w-0', lines === 2 ? 'line-clamp-2' : 'truncate', className)}
    >
      {text}
    </span>
  );

  if (!truncated) return label;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{label}</TooltipTrigger>
      <CardTooltipContent align="start" side="top">
        {text}
      </CardTooltipContent>
    </Tooltip>
  );
};

type HintProps = {
  label: string;
  children: ReactNode;
};

export const Hint = ({ label, children }: HintProps) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span
        tabIndex={0}
        className="inline-flex shrink-0 rounded-sm outline-none"
        aria-label={label}
      >
        {children}
      </span>
    </TooltipTrigger>
    <CardTooltipContent className="max-w-xs">{label}</CardTooltipContent>
  </Tooltip>
);
