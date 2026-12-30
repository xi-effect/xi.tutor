import { useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@xipkg/badge';
import { Button } from '@xipkg/button';
import { Checkbox } from '@xipkg/checkbox';
import { DatePicker } from '@xipkg/datepicker';
import { Calendar, ChevronSmallBottom, Close, Search } from '@xipkg/icons';
import { Input } from '@xipkg/input';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { cn } from '@xipkg/utils';
import { toast } from 'sonner';
import {
  modalCancelButtonClass,
  modalConfirmButtonClass,
  pageSwitcherIndicatorClass,
  pageSwitcherTabClass,
  pageSwitcherTrackClass,
} from 'common.ui';
import { directoryClassrooms, directoryStudents } from '../mocks';
import type { HomeworkClassroom, HomeworkItem, HomeworkTarget } from '../types';
import { automatic, recipients, validation, type Change } from '../workflow';
import { Sheet } from './Sheet';
import { StudentAvatar } from './StudentAvatar';

const dateKeys = ['opensAt', 'dueAt', 'closesAt'] as const;
type DateKey = (typeof dateKeys)[number];

const datePopoverClass =
  'dark:bg-background-surface border-border-default z-[80] min-w-[280px] rounded-2xl border p-0 shadow-lg';

const splitDate = (iso: string | null) => {
  if (!iso) return { date: null as Date | null, time: '00:00' };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { date: null as Date | null, time: '00:00' };
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return { date, time: `${hours}:${minutes}` };
};

const combineDate = (date: Date, time: string) => {
  const [hours, minutes] = time.split(':').map((part) => Number(part));
  const next = new Date(date);
  next.setHours(Number.isFinite(hours) ? hours : 0, Number.isFinite(minutes) ? minutes : 0, 0, 0);
  return next.toISOString();
};

const DateField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (next: string | null) => void;
}) => {
  const { t, i18n } = useTranslation('homework');
  const { date, time } = splitDate(value);
  const formatted = date
    ? date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  const clear = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    onChange(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-s-base text-text-primary font-medium">{label}</span>
      <div className="flex min-w-0 items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <DatePicker
            calendarProps={{
              mode: 'single',
              selected: date ?? undefined,
              required: false,
              onSelect: (next) => {
                if (!next) {
                  onChange(null);
                  return;
                }
                onChange(combineDate(next, time));
              },
            }}
            classNamePopoverContent={datePopoverClass}
            popoverContentProps={{ side: 'bottom', align: 'start' }}
          >
            <Button
              type="button"
              variant="text"
              size="s"
              className={cn(
                'border-border-default hover:bg-background-page text-text-primary h-9 w-full cursor-pointer justify-start gap-2 rounded-lg border bg-transparent px-3 text-left text-sm font-normal normal-case',
                date && 'pr-9',
              )}
            >
              {formatted ? (
                formatted
              ) : (
                <span className="text-text-disabled">{t('flow.notSet')}</span>
              )}
              {date ? null : <Calendar className="fill-icon-brand ml-auto size-4 shrink-0" />}
            </Button>
          </DatePicker>
          {date ? (
            <button
              type="button"
              aria-label={t('flow.clearDate')}
              className="absolute top-1/2 right-3 z-10 flex size-4 -translate-y-1/2 cursor-pointer appearance-none items-center justify-center border-0 bg-transparent p-0 shadow-none outline-none"
              onPointerDown={clear}
            >
              <Close className="fill-icon-secondary hover:fill-icon-primary pointer-events-none size-4" />
            </button>
          ) : null}
        </div>
        <Input
          type="time"
          variant="s"
          aria-label={label}
          value={date ? time : ''}
          disabled={!date}
          className="w-[7.25rem] shrink-0"
          onChange={(event) => {
            if (!date) return;
            onChange(combineDate(date, event.target.value || '00:00'));
          }}
        />
      </div>
    </div>
  );
};

const RoomBlock = ({
  room,
  names,
  selected,
  fixed,
  query = '',
  opened,
  onOpened,
  onToggle,
}: {
  room: HomeworkClassroom;
  names: Map<string, string>;
  selected: string[];
  fixed: (id: string) => boolean;
  query: string;
  opened: boolean | undefined;
  onOpened: (open: boolean) => void;
  onToggle: (ids: string[], add: boolean) => void;
}) => {
  const { t } = useTranslation('homework');
  const options = room.memberIds.filter((id) => !fixed(id));
  const all = room.memberIds.length > 0 && room.memberIds.every((id) => selected.includes(id));
  const expandable = room.memberIds.length > 1;
  const partial = selected.length > 0 && !all;
  const open = expandable && (query.length > 0 || (opened ?? partial));
  const solo = room.memberIds.length === 1 ? names.get(room.memberIds[0]) || '' : '';
  const roomMatches = room.name.toLowerCase().includes(query);
  const members = room.memberIds.filter((id) => {
    if (!query || roomMatches) return true;
    return (names.get(id) || '').toLowerCase().includes(query);
  });

  const selectRoom = () => {
    if (!options.length) return;
    onToggle(
      options.filter((id) => all || !selected.includes(id)),
      !all,
    );
  };

  return (
    <div className="border-border-default bg-background-surface overflow-hidden rounded-2xl border">
      <div className="flex items-center gap-3 px-3 py-2.5">
        <Checkbox
          checked={all ? true : partial ? 'indeterminate' : false}
          disabled={!options.length}
          aria-label={room.name}
          onCheckedChange={selectRoom}
        />
        {solo ? <StudentAvatar name={solo} /> : null}
        <button
          type="button"
          className="text-text-primary min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-sm font-medium shadow-none"
          onClick={expandable ? () => onOpened(!open) : selectRoom}
        >
          {room.name}
        </button>
        <span className="text-text-secondary shrink-0 text-xs tabular-nums">
          {selected.length} / {room.memberIds.length}
        </span>
        {expandable ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={t(open ? 'rows.collapse' : 'rows.expand')}
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0 shadow-none"
            onClick={() => onOpened(!open)}
          >
            <ChevronSmallBottom
              className={cn(
                'fill-icon-secondary size-4 transition-transform',
                open && 'rotate-180',
              )}
            />
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="border-border-default flex flex-col gap-0.5 border-t px-2 py-2">
          {members.map((id) => {
            const locked = fixed(id);
            const name = names.get(id) || '';
            const checked = selected.includes(id);
            return (
              <div
                key={id}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-2 py-1.5',
                  locked ? 'opacity-70' : 'hover:bg-background-page cursor-pointer',
                )}
                onClick={() => {
                  if (!locked) onToggle([id], !checked);
                }}
              >
                <span onClick={(event) => event.stopPropagation()}>
                  <Checkbox
                    size="s"
                    checked={checked}
                    disabled={locked}
                    aria-label={name}
                    onCheckedChange={(next) => onToggle([id], next === true)}
                  />
                </span>
                <StudentAvatar name={name} />
                <span className="text-text-primary min-w-0 flex-1 truncate text-sm">{name}</span>
                {locked ? (
                  <Badge variant="secondary" size="s" className="shrink-0">
                    {t('flow.started')}
                  </Badge>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

export function Assign({
  item,
  change,
  close,
  edit,
  initialClassroomId,
  presetClassroom,
}: {
  item: HomeworkItem;
  change: Change;
  close: () => void;
  edit: () => void;
  initialClassroomId?: string;
  presetClassroom?: HomeworkClassroom;
}) {
  const { t } = useTranslation('homework');
  const discarded = useRef(new Map<string, HomeworkTarget>());
  const [targets, setTargets] = useState(() => {
    if (item.targets.length > 0 || !initialClassroomId) return item.targets;
    const room =
      presetClassroom ??
      [...item.classrooms, ...directoryClassrooms].find((entry) => entry.id === initialClassroomId);
    if (!room) return item.targets;
    return [
      {
        id: crypto.randomUUID(),
        classroomId: room.id,
        studentIds: room.memberIds,
        opensAt: null,
        dueAt: null,
        closesAt: null,
      },
    ];
  });
  const [search, setSearch] = useState('');
  const [dates, setDates] = useState(false);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [individual, setIndividual] = useState(item.targets.length > 0);
  const error = validation(item);
  const count = targets.reduce((sum, target) => sum + target.studentIds.length, 0);
  const invalid = targets.some(
    ({ opensAt: o, dueAt: d, closesAt: c }) =>
      (o && c && o >= c) || (o && d && o >= d) || (d && c && d > c),
  );
  const total = item.content.questions.length;
  const rooms = [
    ...new Map(
      [
        ...item.classrooms,
        ...directoryClassrooms,
        ...(presetClassroom ? [presetClassroom] : []),
      ].map((room) => [room.id, room]),
    ).values(),
  ];
  const names = new Map([...item.students, ...directoryStudents].map((s) => [s.id, s.name]));
  const query = search.trim().toLowerCase();
  const toggle = (room: string, ids: string[], add: boolean) => {
    const previous = targets.find((target) => target.classroomId === room);
    if (!add && previous) discarded.current.set(room, previous);
    const datesSource = individual
      ? discarded.current.get(room)
      : (targets[0] ?? discarded.current.get(room));
    const next = targets
      .map((target) =>
        target.classroomId === room
          ? { ...target, studentIds: target.studentIds.filter((id) => !ids.includes(id)) }
          : target,
      )
      .filter((target) => target.studentIds.length);
    if (add) {
      const same = next.find((target) => target.classroomId === room);
      if (same) same.studentIds = [...same.studentIds, ...ids];
      else
        next.push({
          id: crypto.randomUUID(),
          studentIds: ids,
          classroomId: room,
          opensAt: datesSource?.opensAt ?? null,
          dueAt: datesSource?.dueAt ?? null,
          closesAt: datesSource?.closesAt ?? null,
        });
    }
    setTargets(next);
  };
  const setDate = (target: HomeworkTarget, key: DateKey, value: string | null) => {
    setTargets(
      targets.map((current) =>
        !individual || current.id === target.id ? { ...current, [key]: value } : current,
      ),
    );
  };
  const save = () => {
    try {
      change(item.id, (fresh) => {
        if (
          fresh.archived ||
          fresh.updatedAt !== item.updatedAt ||
          fresh.attempts.some(
            (attempt) =>
              !targets.some(
                (target) =>
                  target.classroomId === attempt.classroomId &&
                  target.studentIds.includes(attempt.studentId),
              ),
          )
        )
          throw new Error();
        return recipients(fresh, targets);
      });
      toast.success(t('flow.assigned'));
      close();
    } catch {
      toast.error(t('flow.saveError'));
    }
  };
  const visible = rooms.filter(
    (room) =>
      query === '' ||
      room.name.toLowerCase().includes(query) ||
      room.memberIds.some((id) => (names.get(id) || '').toLowerCase().includes(query)),
  );
  const steps = [
    { id: 'people', label: t('flow.people') },
    { id: 'dates', label: t('flow.dates') },
  ];

  return (
    <Sheet
      close={close}
      title={t(item.targets.length ? 'flow.manage' : 'menu.assign')}
      subtitle={item.title.trim() || t('draftTitle')}
      footer={
        error ? (
          <Button
            type="button"
            variant="primary"
            className={modalConfirmButtonClass}
            onClick={edit}
          >
            {t('menu.edit')}
          </Button>
        ) : (
          <>
            {dates ? (
              <Button
                type="button"
                variant="none"
                className={cn(modalCancelButtonClass, 'mr-auto')}
                onClick={() => setDates(false)}
              >
                {t('flow.back')}
              </Button>
            ) : (
              <span className="text-text-secondary text-s-base mr-auto">
                {t('flow.selected', { count })}
              </span>
            )}
            {dates ? (
              <span className="text-text-secondary text-s-base">
                {t('flow.selected', { count })}
              </span>
            ) : null}
            <Button
              type="button"
              variant="primary"
              className={modalConfirmButtonClass}
              disabled={!count || (dates && invalid)}
              onClick={dates ? save : () => setDates(true)}
            >
              {t(!dates ? 'flow.next' : item.targets.length ? 'flow.save' : 'menu.assign')}
            </Button>
          </>
        )
      }
    >
      {error ? (
        <p
          role="alert"
          className="bg-status-info-background text-text-primary text-s-base rounded-2xl p-4 leading-5"
        >
          {t('flow.' + error.reason, { index: error.index })}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <SwitcherAnimate
            tabs={steps}
            activeTab={dates ? 'dates' : 'people'}
            onChange={(id) => {
              if (id === 'dates' && !count) return;
              setDates(id === 'dates');
            }}
            className={cn(pageSwitcherTrackClass, '!w-full')}
            tabClassName={cn(pageSwitcherTabClass, '!flex-1 !justify-center !text-center')}
            indicatorClassName={pageSwitcherIndicatorClass}
          />
          {!dates ? (
            <>
              <Input
                value={search}
                variant="m"
                placeholder={t('flow.search')}
                autoComplete="off"
                before={<Search className="fill-icon-secondary size-4" />}
                onChange={(event) => setSearch(event.target.value)}
              />
              {!visible.length ? (
                <p className="text-text-secondary py-8 text-center text-sm">{t('flow.none')}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {visible.map((room) => (
                    <RoomBlock
                      key={room.id}
                      room={room}
                      names={names}
                      query={query}
                      opened={opened[room.id]}
                      selected={targets
                        .filter((target) => target.classroomId === room.id)
                        .flatMap((target) => target.studentIds)}
                      fixed={(id) =>
                        item.attempts.some(
                          (attempt) => attempt.studentId === id && attempt.classroomId === room.id,
                        )
                      }
                      onOpened={(open) => setOpened((current) => ({ ...current, [room.id]: open }))}
                      onToggle={(ids, add) => toggle(room.id, ids, add)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="bg-background-page text-text-secondary text-s-base rounded-2xl p-4 leading-5">
                {total
                  ? t('flow.summary', {
                      total,
                      auto: item.content.questions.filter(automatic).length,
                    })
                  : t('flow.readOnly')}
              </div>
              {targets.length > 1 ? (
                <label className="flex cursor-pointer items-center gap-3">
                  <Checkbox
                    checked={individual}
                    onCheckedChange={(checked) => {
                      const next = checked === true;
                      setIndividual(next);
                      if (!next)
                        setTargets(
                          targets.map((target) => ({
                            ...target,
                            opensAt: targets[0].opensAt,
                            dueAt: targets[0].dueAt,
                            closesAt: targets[0].closesAt,
                          })),
                        );
                    }}
                  />
                  <span className="text-text-primary text-s-base font-medium">
                    {t('flow.byRoom')}
                  </span>
                </label>
              ) : null}
              {(individual ? targets : targets.slice(0, 1)).map((target) => (
                <div
                  key={target.id}
                  className="border-border-default flex flex-col gap-4 rounded-2xl border p-4"
                >
                  {individual ? (
                    <p className="text-text-primary text-sm font-medium">
                      {rooms.find((room) => room.id === target.classroomId)?.name}
                    </p>
                  ) : null}
                  {dateKeys.map((key) => (
                    <DateField
                      key={key}
                      label={t('flow.' + key)}
                      value={target[key]}
                      onChange={(value) => setDate(target, key, value)}
                    />
                  ))}
                </div>
              ))}
              <p className="text-text-secondary text-xs leading-5">
                {t('flow.dateHint', { zone: Intl.DateTimeFormat().resolvedOptions().timeZone })}
              </p>
              {invalid ? (
                <p role="alert" className="text-text-danger text-s-base">
                  {t('flow.invalid')}
                </p>
              ) : null}
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
