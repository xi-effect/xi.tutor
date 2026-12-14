import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Input } from '@xipkg/input';
import { toast } from 'sonner';
import { directoryClassrooms, directoryStudents } from '../mocks';
import type { HomeworkItem, HomeworkTarget } from '../types';
import { automatic, recipients, validation, type Change } from '../workflow';
import { Sheet } from './Sheet';
import { StudentAvatar } from './StudentAvatar';

const dateKeys = ['opensAt', 'dueAt', 'closesAt'] as const;
function local(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function Assign({
  item,
  change,
  close,
  edit,
}: {
  item: HomeworkItem;
  change: Change;
  close: () => void;
  edit: () => void;
}) {
  const { t } = useTranslation('homework');
  const discarded = useRef(new Map<string, HomeworkTarget>());
  const [targets, setTargets] = useState(item.targets);
  const [search, setSearch] = useState('');
  const [dates, setDates] = useState(false);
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
      [...item.classrooms, ...directoryClassrooms].map((room) => [room.id, room]),
    ).values(),
  ];
  const names = new Map([...item.students, ...directoryStudents].map((s) => [s.id, s.name]));
  const toggle = (room: string, ids: string[], add: boolean) => {
    const previous = targets.find((t) => t.classroomId === room);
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
  const fields = (target: HomeworkTarget) => (
    <div className="grid gap-3 sm:grid-cols-3">
      {dateKeys.map((key) => (
        <label key={key} className="text-text-secondary flex min-w-0 flex-col gap-1 text-xs">
          {t('flow.' + key)}
          <input
            className="border-border-default bg-background-page text-text-primary min-w-0 rounded-lg border px-2 py-2"
            type="datetime-local"
            value={local(target[key])}
            onChange={(event) => {
              const value = event.target.value ? new Date(event.target.value).toISOString() : null;
              setTargets(
                targets.map((x) =>
                  !individual || x.id === target.id ? { ...x, [key]: value } : x,
                ),
              );
            }}
          />
        </label>
      ))}
    </div>
  );
  const save = () => {
    try {
      change(item.id, (fresh) => {
        if (
          fresh.archived ||
          fresh.updatedAt !== item.updatedAt ||
          fresh.attempts.some(
            (a) =>
              !targets.some(
                (target) =>
                  target.classroomId === a.classroomId && target.studentIds.includes(a.studentId),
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
  const match = (s: string) => s.toLowerCase().includes(search.trim().toLowerCase());
  const visible = rooms.filter(
    (room) => match(room.name) || room.memberIds.some((id) => match(names.get(id) || '')),
  );
  return (
    <Sheet
      close={close}
      title={t(item.targets.length ? 'flow.manage' : 'menu.assign')}
      subtitle={item.title}
      footer={
        error ? (
          <Button onClick={edit}>{t('menu.edit')}</Button>
        ) : (
          <>
            {dates && (
              <Button variant="ghost" onClick={() => setDates(false)}>
                {t('flow.back')}
              </Button>
            )}
            <span className="text-text-secondary mr-auto">{t('flow.selected', { count })}</span>
            <Button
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
        <p role="alert" className="bg-status-info-background rounded-xl p-4">
          {t('flow.' + error.reason, { index: error.index })}
        </p>
      ) : (
        <>
          <div className="mb-4 flex gap-2 font-medium">
            {['people', 'dates'].map((key, i) => (
              <button
                key={key}
                disabled={i === 1 && !count}
                onClick={() => setDates(Boolean(i))}
                className={
                  (dates === Boolean(i)
                    ? 'bg-status-info-background text-text-link'
                    : 'text-text-secondary') + ' rounded-lg px-3 py-2'
                }
              >
                {i + 1} · {t('flow.' + key)}
              </button>
            ))}
          </div>
          {!dates ? (
            <>
              <Input
                value={search}
                variant="s"
                placeholder={t('flow.search')}
                onChange={(e) => setSearch(e.target.value)}
              />
              {!visible.length && (
                <p className="text-text-secondary py-6 text-center">{t('flow.none')}</p>
              )}
              {visible.map((room) => {
                const selected = targets
                  .filter((x) => x.classroomId === room.id)
                  .flatMap((x) => x.studentIds);
                const fixed = (id: string) =>
                  item.attempts.some((a) => a.studentId === id && a.classroomId === room.id);
                const options = room.memberIds.filter((id) => !fixed(id));
                const all = room.memberIds.every((id) => selected.includes(id));
                return (
                  <div
                    key={room.id}
                    className="border-border-default border-b py-2 last:border-none"
                  >
                    <label className="hover:bg-background-page flex cursor-pointer items-center gap-3 rounded-lg p-2 font-medium">
                      <input
                        type="checkbox"
                        className="accent-text-link size-4"
                        ref={(el) => {
                          if (el) el.indeterminate = !!selected.length && !all;
                        }}
                        disabled={!options.length}
                        checked={all}
                        onChange={() =>
                          toggle(
                            room.id,
                            options.filter((id) => all || !selected.includes(id)),
                            !all,
                          )
                        }
                      />
                      {room.name}
                      <span className="text-text-secondary ml-auto text-xs">
                        {selected.length} / {room.memberIds.length}
                      </span>
                    </label>
                    {room.kind === 'group' && (
                      <details
                        open={!!search.trim() || (!all && selected.length > 0)}
                        className="pl-7"
                      >
                        <summary className="text-text-link cursor-pointer py-1 text-xs">
                          {t('flow.choose')}
                        </summary>
                        {room.memberIds
                          .filter((id) => match(room.name) || match(names.get(id) || ''))
                          .map((id) => (
                            <label
                              key={id}
                              className="hover:bg-background-page flex items-center gap-2 rounded-lg p-2"
                            >
                              <input
                                className="accent-text-link size-4"
                                type="checkbox"
                                checked={selected.includes(id)}
                                disabled={fixed(id)}
                                onChange={(e) => toggle(room.id, [id], e.target.checked)}
                              />
                              <StudentAvatar name={names.get(id) || ''} />
                              {names.get(id)}
                              {fixed(id) && <small>{t('flow.started')}</small>}
                            </label>
                          ))}
                      </details>
                    )}
                  </div>
                );
              })}
            </>
          ) : (
            <>
              <div className="bg-background-page mb-4 rounded-xl p-3">
                {total
                  ? t('flow.summary', {
                      total,
                      auto: item.content.questions.filter(automatic).length,
                    })
                  : t('flow.readOnly')}
              </div>
              {targets.length > 1 && (
                <label className="mb-4 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={individual}
                    onChange={(e) => {
                      setIndividual(e.target.checked);
                      if (!e.target.checked)
                        setTargets(
                          targets.map((x) => ({
                            ...x,
                            opensAt: targets[0].opensAt,
                            dueAt: targets[0].dueAt,
                            closesAt: targets[0].closesAt,
                          })),
                        );
                    }}
                  />
                  {t('flow.byRoom')}
                </label>
              )}
              {(individual ? targets : targets.slice(0, 1)).map((target) => (
                <div key={target.id} className="mb-4">
                  {individual && (
                    <p className="mb-2 font-medium">
                      {rooms.find((r) => r.id === target.classroomId)?.name}
                    </p>
                  )}
                  {fields(target)}
                </div>
              ))}
              <p className="text-text-secondary text-xs leading-5">
                {t('flow.dateHint', { zone: Intl.DateTimeFormat().resolvedOptions().timeZone })}
              </p>
              {invalid && (
                <p role="alert" className="text-text-danger mt-2">
                  {t('flow.invalid')}
                </p>
              )}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
