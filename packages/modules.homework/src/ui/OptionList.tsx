import { DndContext, closestCenter } from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  SortableContext,
  useSortable,
  arrayMove,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, Move, Trash } from '@xipkg/icons';
import { useTranslation } from 'react-i18next';
import { createOption, toggleOptionCorrect } from '../model';
import { MAX_OPTIONS, type HomeworkQuestion } from '../types';

type Props = { question: HomeworkQuestion; onChange: (q: HomeworkQuestion) => void };

function OptionRow({ question, onChange, index }: Props & { index: number }) {
  const { t } = useTranslation('homeworkEditor');
  const { options } = question;
  const option = options[index];
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: option.id,
  });
  const label = t('optionPlaceholder') + ' ' + (index + 1);
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="group/row flex items-center gap-1"
    >
      <button
        className="hw-icon cursor-grab touch-none"
        {...attributes}
        {...listeners}
        aria-label={t('drag')}
      >
        <Move className="size-4" />
      </button>
      <textarea
        rows={1}
        className="hw-field [field-sizing:content] min-w-0 flex-1 resize-y"
        aria-label={label}
        placeholder={label}
        value={option.text}
        onChange={(e) =>
          onChange({
            ...question,
            options: options.map((o) => (o === option ? { ...o, text: e.target.value } : o)),
          })
        }
      />
      <button
        className="hw-icon"
        aria-label={t('markCorrect')}
        title={t('markCorrect')}
        aria-pressed={option.isCorrect}
        onClick={() => onChange(toggleOptionCorrect(question, option.id))}
      >
        <Check className="size-4" />
      </button>
      <button
        className="hw-icon sm:opacity-0 sm:group-focus-within/row:opacity-100 sm:group-hover/row:opacity-100"
        disabled={options.length <= 1}
        aria-label={t('delete')}
        onClick={() => onChange({ ...question, options: options.filter((o) => o !== option) })}
      >
        <Trash className="size-4" />
      </button>
    </div>
  );
}
export function OptionList({ question, onChange }: Props) {
  const { t } = useTranslation('homeworkEditor');
  const { options } = question;
  return (
    <DndContext
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return;
        const index = (id: string | number) => options.findIndex((o) => o.id === id);
        onChange({ ...question, options: arrayMove(options, index(active.id), index(over.id)) });
      }}
    >
      <SortableContext items={options} strategy={verticalListSortingStrategy}>
        {options.map((option, index) => (
          <OptionRow key={option.id} {...{ question, onChange, index }} />
        ))}
      </SortableContext>
      {options.length >= MAX_OPTIONS ? (
        <small>{t('optionLimit')}</small>
      ) : (
        <button
          className="text-text-link ml-9 w-fit py-1"
          onClick={() => onChange({ ...question, options: [...options, createOption()] })}
        >
          + {t('addOption')}
        </button>
      )}
    </DndContext>
  );
}
