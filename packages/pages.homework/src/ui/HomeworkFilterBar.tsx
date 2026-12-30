import {
  forwardRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { Check, ChevronSmallBottom, Search } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import type { AssignmentStatus, HomeworkClassroom, HomeworkStudent } from '../types';

const SEARCH_MAX = 200;

const popoverClass =
  'bg-background-surface text-text-primary z-50 flex w-[min(280px,calc(100vw-32px))] max-w-[min(280px,calc(100vw-32px))] flex-col gap-3 overflow-hidden rounded-2xl border border-border-default p-4 shadow-[0px_4px_16px_rgba(0,0,0,0.08)] outline-none';

type FilterChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  open?: boolean;
  selected?: boolean;
};

const FilterChip = forwardRef<HTMLButtonElement, FilterChipProps>(
  ({ open = false, selected = false, children, className, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'box-border flex h-[33px] w-fit max-w-full shrink-0 cursor-pointer items-center gap-2 rounded-full border py-2 pr-3 pl-4',
        'text-s-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-offset-1',
        open
          ? 'bg-status-info-background border-border-focus text-text-primary'
          : selected
            ? 'bg-background-surface border-border-focus text-text-primary'
            : 'bg-background-surface border-border-control text-text-primary',
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <ChevronSmallBottom
        className={cn(
          'size-4 shrink-0 transition-transform',
          open || selected ? 'fill-icon-brand' : 'fill-icon-secondary',
          open && 'rotate-180',
        )}
      />
    </button>
  ),
);

FilterChip.displayName = 'FilterChip';

const FilterOption = ({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) => {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect();
    }
  };

  return (
    <div
      role="menuitemcheckbox"
      aria-checked={selected}
      tabIndex={0}
      className="text-s-base text-text-primary flex w-full min-w-0 cursor-pointer items-center gap-3 bg-transparent text-left font-medium outline-none"
      onClick={onSelect}
      onPointerDown={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      <span
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-md border bg-transparent',
          selected
            ? 'border-border-focus bg-action-primary-background-default'
            : 'border-border-control',
        )}
      >
        {selected ? <Check className="fill-background-surface size-3.5" /> : null}
      </span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </div>
  );
};

const MultiFilter = ({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ id: string; label: string }>;
  value: string[];
  onChange: (value: string[]) => void;
}) => {
  const { t } = useTranslation('homework');
  const [open, setOpen] = useState(false);

  const toggle = (id: string) => {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FilterChip open={open} selected={value.length > 0}>
          {label}
        </FilterChip>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={8}
        collisionPadding={16}
        className={popoverClass}
      >
        {options.length === 0 ? (
          <p className="text-s-base text-text-secondary m-0">{t('filters.empty')}</p>
        ) : (
          <div className="flex max-h-[min(16rem,40dvh)] flex-col gap-3 overflow-y-auto">
            {options.map((option) => (
              <FilterOption
                key={option.id}
                selected={value.includes(option.id)}
                onSelect={() => toggle(option.id)}
              >
                {option.label}
              </FilterOption>
            ))}
          </div>
        )}
        {value.length > 0 ? (
          <button
            type="button"
            className="text-s-base text-text-link w-fit bg-transparent px-1 py-1 text-left font-medium"
            onClick={() => onChange([])}
          >
            {t('filters.reset')}
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
};

const STATUS_ORDER: AssignmentStatus[] = ['draft', 'scheduled', 'open', 'closed'];

const isAssignmentStatus = (value: string): value is AssignmentStatus =>
  STATUS_ORDER.some((status) => status === value);

type HomeworkFilterBarProps = {
  query: string;
  onQueryChange: (value: string) => void;
  placeholder: string;
  classrooms?: HomeworkClassroom[];
  classroomIds?: string[];
  onClassroomsChange?: (ids: string[]) => void;
  statuses?: AssignmentStatus[];
  onStatusesChange?: (statuses: AssignmentStatus[]) => void;
  students?: HomeworkStudent[];
  studentIds?: string[];
  onStudentsChange?: (ids: string[]) => void;
  afterSearch?: ReactNode;
  extraActive?: boolean;
  onExtraReset?: () => void;
  trailing?: ReactNode;
};

export const HomeworkFilterBar = ({
  query,
  onQueryChange,
  placeholder,
  classrooms,
  classroomIds = [],
  onClassroomsChange,
  statuses,
  onStatusesChange,
  students,
  studentIds = [],
  onStudentsChange,
  trailing,
  extraActive = false,
  onExtraReset,
  afterSearch,
}: HomeworkFilterBarProps) => {
  const { t } = useTranslation('homework');
  const filtersActive = Boolean(
    query.trim() ||
    classroomIds.length > 0 ||
    studentIds.length > 0 ||
    (statuses && statuses.length > 0) ||
    extraActive,
  );

  const reset = () => {
    onQueryChange('');
    onClassroomsChange?.([]);
    onStudentsChange?.([]);
    onStatusesChange?.([]);
    onExtraReset?.();
  };

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="border-border-control bg-background-surface focus-within:border-border-focus flex h-[33px] w-full items-center gap-2 rounded-full border px-3 sm:w-64">
        <Search className="fill-icon-secondary size-4 shrink-0" />
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value.slice(0, SEARCH_MAX))}
          placeholder={placeholder}
          maxLength={SEARCH_MAX}
          className="text-s-base text-text-primary placeholder:text-text-secondary min-w-0 flex-1 bg-transparent leading-5 font-medium outline-none"
        />
      </div>

      {afterSearch}

      {classrooms && onClassroomsChange ? (
        <MultiFilter
          label={
            classroomIds.length > 0
              ? t('filters.classroomCount', { count: classroomIds.length })
              : t('filters.classroom')
          }
          options={classrooms.map((classroom) => ({ id: classroom.id, label: classroom.name }))}
          value={classroomIds}
          onChange={onClassroomsChange}
        />
      ) : null}

      {students && onStudentsChange ? (
        <MultiFilter
          label={
            studentIds.length > 0
              ? t('filters.studentCount', { count: studentIds.length })
              : t('filters.student')
          }
          options={students.map((student) => ({ id: student.id, label: student.name }))}
          value={studentIds}
          onChange={onStudentsChange}
        />
      ) : null}

      {statuses && onStatusesChange ? (
        <MultiFilter
          label={
            statuses.length > 0
              ? t('filters.statusCount', { count: statuses.length })
              : t('filters.status')
          }
          options={STATUS_ORDER.map((status) => ({ id: status, label: t(`status.${status}`) }))}
          value={statuses}
          onChange={(next) => onStatusesChange(next.filter(isAssignmentStatus))}
        />
      ) : null}

      {filtersActive ? (
        <button
          type="button"
          className="text-s-base text-text-link hover:text-text-link h-auto bg-transparent px-2 py-1 font-medium"
          onClick={reset}
        >
          {t('filters.resetAll')}
        </button>
      ) : null}

      {trailing ? <div className="sm:ml-auto">{trailing}</div> : null}
    </div>
  );
};
