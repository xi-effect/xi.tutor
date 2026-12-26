import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { Check, MoreVert, Trash, Upload } from '@xipkg/icons';
import { cardMenuItemClass, cardMenuSurfaceClass } from 'common.ui';
import { moveBlock } from 'modules.editor/blocks';
import { useContext, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { checkAnswer, createOption, duplicateQuestion, optionNode } from '../model';
import { isChoiceQuestionType, MAX_OPTIONS, type HomeworkQuestion } from '../types';
import { PreviewContext } from '../previewContext';
import { HomeworkPreview } from './HomeworkPreview';
import { HomeworkReviewTools } from './HomeworkReviewTools';
import { QUESTION_TYPE_ICONS } from './questionTypeIcons';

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
  const addOption = () => {
    const pos = getPos();
    if (pos === undefined || !editor.isEditable) return;
    if (node.childCount >= MAX_OPTIONS) return;
    editor.commands.insertContentAt(pos + node.nodeSize - 1, optionNode(createOption()));
  };
  const wrapperRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!preview || !required) return;
    const host =
      wrapperRef.current?.closest('.node-homeworkAnswer') ?? wrapperRef.current?.parentElement;
    const previous = host?.previousElementSibling;
    if (!previous || previous.querySelector('[data-required-star]')) return;
    const star = document.createElement('span');
    star.dataset.requiredStar = '1';
    star.className = 'text-text-danger';
    star.textContent = ' *';
    previous.appendChild(star);
    return () => star.remove();
  }, [preview, required, question.id]);
  return (
    <NodeViewWrapper spellCheck={false} ref={wrapperRef} data-question-id={question.id}>
      {preview ? (
        preview.render ? (
          preview.render(question)
        ) : (
          <>
            <HomeworkPreview key={preview.reset} question={question} />
            {preview.review ? (
              <HomeworkReviewTools question={question} review={preview.review} />
            ) : null}
          </>
        )
      ) : (
        <div
          data-answer-id={question.id}
          className="hw-answer group/answer"
          data-active={selected}
          spellCheck={false}
        >
          <div className="text-text-secondary flex items-center gap-1">
            <Icon className="fill-icon-secondary size-4" />
            <span className="mr-auto ml-1 font-medium">
              {t('types.' + type)}
              {required ? ' *' : ''}
            </span>
            <small className="hw-check-kind text-text-secondary hidden sm:block">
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
                    if (pos === undefined) return;
                    const copy = duplicateQuestion(question);
                    editor.commands.insertContentAt(pos + node.nodeSize, {
                      type: node.type.name,
                      attrs: { question: copy },
                      content: isChoiceQuestionType(type)
                        ? copy.options.map(optionNode)
                        : undefined,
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
          {isChoiceQuestionType(type) && (
            <>
              <NodeViewContent className="hw-options" />
              {node.childCount >= MAX_OPTIONS ? (
                <small>{t('optionLimit')}</small>
              ) : (
                <button type="button" className="hw-add-option" onClick={addOption}>
                  + {t('addOption')}
                </button>
              )}
            </>
          )}
          {type === 'short_text' && (
            <div className="flex flex-col gap-1">
              {accepted.map((answer, index) => (
                <div key={index} className="flex items-center gap-1">
                  <input
                    className="hw-field min-w-0 flex-1"
                    type="text"
                    value={answer}
                    aria-label={t('correctAnswer')}
                    placeholder={t('answerHint')}
                    spellCheck={false}
                    onChange={(e) =>
                      changeAccepted(accepted.map((a, i) => (i === index ? e.target.value : a)))
                    }
                  />
                  {(answer || accepted.length > 1) && (
                    <button
                      type="button"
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
                  type="button"
                  className="hw-add-option"
                  onClick={() => update({ alternatives: [...alternatives, ''] })}
                >
                  + {t('alternative')}
                </button>
              )}
            </div>
          )}
          {type === 'long_text' && (
            <div className="hw-field text-text-secondary min-h-14" spellCheck={false}>
              {t('preview.longPlaceholder')}
            </div>
          )}
          {type === 'file' && (
            <div
              className="border-border-default text-text-secondary flex items-center justify-center gap-2 rounded-lg border border-dashed py-3"
              spellCheck={false}
            >
              <Upload className="size-4" />
              {t('preview.file')}
            </div>
          )}
        </div>
      )}
      {preview && isChoiceQuestionType(type) ? (
        <NodeViewContent className="hw-options hidden" />
      ) : null}
    </NodeViewWrapper>
  );
}
