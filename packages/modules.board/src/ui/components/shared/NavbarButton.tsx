import { forwardRef } from 'react';
import { cn } from '@xipkg/utils';
import { boardIconClass } from '../../boardTheme';

type NavbarButtonPropsT = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  isActive: boolean;
  isRepeating?: boolean;
  icon?: React.ReactNode;
  title?: string;
};

export const NavbarButton = forwardRef<HTMLButtonElement, NavbarButtonPropsT>(
  ({ isActive, isRepeating = false, icon, title, className, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-label={title}
      aria-pressed={isActive}
      data-isactive={isActive}
      data-isrepeating={isRepeating}
      className={cn(
        'pointer-events-auto flex shrink-0 items-center justify-center rounded-lg transition-colors',
        'size-12 touch-manipulation sm:size-6 lg:size-8',
        boardIconClass,
        isActive ? 'bg-status-info-background' : 'hover:bg-status-info-background bg-transparent',
        isRepeating && 'ring-border-focus ring-2 ring-inset',
        'disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {icon ?? title}
    </button>
  ),
);

NavbarButton.displayName = 'NavbarButton';
