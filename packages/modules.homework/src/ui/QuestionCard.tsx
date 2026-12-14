import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { Check, MoreVert, Move, Trash, Upload } from '@xipkg/icons';
import { cardMenuItemClass, cardMenuSurfaceClass } from 'common.ui';
import { moveBlock } from 'modules.editor/blocks';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { checkAnswer, duplicateQuestion } from '../model';
import { isChoiceQuestionType, type HomeworkQuestion } from '../types';
import { PreviewContext } from '../previewContext';
import { HomeworkPreview } from './HomeworkPreview';
import { QUESTION_TYPE_ICONS } from './questionTypeIcons';
import { OptionList } from './OptionList';

export function QuestionCard({
  node,
  editor,
  selected,
  updateAttributes,
  getPos,
  deleteNode,
}: NodeViewProps) {
  const { t } = useTranslation('homeworkEditor');
  const preview = useContext(PreviewContext);
  const question: HomeworkQuestion = node.attrs.question;
  const { type, required, alternatives = [], correctAnswer } = question;
  const Icon = QUESTION_TYPE_ICONS[type];
  const update = (patch: Partial<HomeworkQuestion>) => {
    if (editor.isEditable) updateAttributes({ question: { ...question, ...patch } });
  };
  const accepted = [correctAnswer, ...alternatives];
  const changeAccepted = ([first = '', ...rest]: string[]) =>
    update({ correctAnswer: first, alternatives: rest });
  const move = (direction: 'up' | 'down') => {
    const pos = getPos();
    if (pos !== undefined) moveBlock(editor, direction, { editor, node, pos });
  };
  return (
    <NodeViewWrapper contentEditable={false}>
      {preview ? (
        preview.render ? (
          preview.render(question)
        ) : (
          <HomeworkPreview key={preview.reset} question={question} />
        )
      ) : (
        <div data-answer-id={question.id} className="hw-answer" data-active={selected}>
          <div className="text-text-secondary flex items-center gap-1">
            <div
              role="button"
              tabIndex={0}
              draggable
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.currentTarget.click();
                }
              }}
              className="hw-icon cursor-grab"
              data-drag-handle=""
              aria-label={t('drag')}
              onClick={() => {
                const pos = getPos();
                if (pos !== undefined) editor.chain().focus().setNodeSelection(pos).run();
              }}
            >
              <Move className="pointer-events-none size-4" />
            </div>
            <Icon className="fill-icon-secondary size-4" />
            <span className="mr-auto ml-1 font-medium">
              {t('types.' + type)}
              {required ? ' *' : ''}
            </span>
            <small className="text-text-secondary hidden sm:block">
              {t(checkAnswer(question, '') === null ? 'manual' : 'automatic')}
            </small>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button className="hw-icon" aria-label={t('more')}>
                  <MoreVert className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={cardMenuSurfaceClass}
                onCloseAutoFocus={(e) => e.preventDefault()}
              >
                <DropdownMenuItem
                  className={cardMenuItemClass}
                  onSelect={() => update({ required: !required })}
                >
                  {t('required')}
                  {required && <Check className="size-4" />}
                </DropdownMenuItem>
                {(['up', 'down'] as const).map((d) => (
                  <DropdownMenuItem key={d} className={cardMenuItemClass} onSelect={() => move(d)}>
                    {t(d === 'up' ? 'moveUp' : 'moveDown')}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem
                  className={cardMenuItemClass}
                  onSelect={() => {
                    const pos = getPos();
                    if (pos !== undefined)
                      editor.commands.insertContentAt(pos + node.nodeSize, {
                        type: node.type.name,
                        attrs: { question: duplicateQuestion(question) },
                      });
                  }}
                >
                  {t('duplicate')}
                </DropdownMenuItem>
                <DropdownMenuItem className={cardMenuItemClass} onSelect={() => deleteNode()}>
                  {t('delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {isChoiceQuestionType(type) && <OptionList question={question} onChange={update} />}
          {type === 'short_text' && (
            <div className="ml-1 flex flex-col gap-1 sm:ml-9">
              {accepted.map((answer, index) => (
                <div key={index} className="flex items-center gap-1">
                  <input
                    className="hw-field min-w-0 flex-1"
                    value={answer}
                    aria-label={t('correctAnswer')}
                    placeholder={t('answerHint')}
                    onChange={(e) =>
                      changeAccepted(accepted.map((a, i) => (i === index ? e.target.value : a)))
                    }
                  />
                  {(answer || accepted.length > 1) && (
                    <button
                      className="hw-icon"
                      aria-label={t('delete')}
                      onClick={() => changeAccepted(accepted.filter((_, i) => i !== index))}
                    >
                      <Trash className="size-4" />
                    </button>
                  )}
                </div>
              ))}
              {accepted.every((a) => a.trim()) && (
                <button
                  className="text-text-link w-fit py-1"
                  onClick={() => update({ alternatives: [...alternatives, ''] })}
                >
                  + {t('alternative')}
                </button>
              )}
            </div>
          )}
          {type === 'long_text' && (
            <div className="hw-field text-text-secondary ml-1 min-h-14 sm:ml-9">
              {t('preview.longPlaceholder')}
            </div>
          )}
          {type === 'file' && (
            <div className="border-border-default text-text-secondary flex items-center justify-center gap-2 rounded-lg border border-dashed py-3">
              <Upload className="size-4" />
              {t('preview.file')}
            </div>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
}
