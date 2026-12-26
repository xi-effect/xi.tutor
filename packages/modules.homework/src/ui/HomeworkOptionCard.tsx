import { NodeViewWrapper, useEditorState, type NodeViewProps } from '@tiptap/react';
import { Checkbox } from '@xipkg/checkbox';
import { Radio, RadioItem } from '@xipkg/radio';
import { useTranslation } from 'react-i18next';
import { normalizeQuestion } from '../model';
import { isChoiceQuestionType } from '../types';

export function HomeworkOptionCard({ node, editor, getPos, updateAttributes }: NodeViewProps) {
  const { t } = useTranslation('homeworkEditor');
  const optionId = String(node.attrs.id ?? '');
  const text = typeof node.attrs.text === 'string' ? node.attrs.text : '';
  const isCorrect = node.attrs.isCorrect === true;
  const pos = getPos();
  const parent = pos === undefined ? null : editor.state.doc.resolve(pos).parent;
  const question = normalizeQuestion(parent?.attrs.question);
  const index = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const currentPos = getPos();
      if (currentPos === undefined) return 0;
      const currentParent = current.state.doc.resolve(currentPos).parent;
      let offset = current.state.doc.resolve(currentPos).start();
      for (let childIndex = 0; childIndex < currentParent.childCount; childIndex += 1) {
        if (offset === currentPos) return childIndex;
        offset += currentParent.child(childIndex).nodeSize;
      }
      let found = 0;
      currentParent.forEach((child, _offset, childIndex) => {
        if (child.attrs.id === optionId) found = childIndex;
      });
      return found;
    },
  });
  const label = t('optionPlaceholder') + ' ' + (index + 1);
  const exclusive = question?.type === 'single_choice' || question?.type === 'dropdown';

  const setCorrect = (nextCorrect: boolean) => {
    const currentPos = getPos();
    if (currentPos === undefined) return;
    const { state } = editor;
    const $pos = state.doc.resolve(currentPos);
    const currentParent = $pos.parent;
    const currentQuestion = normalizeQuestion(currentParent.attrs.question);
    if (!currentQuestion) return;
    const exclusiveChoice =
      currentQuestion.type === 'single_choice' || currentQuestion.type === 'dropdown';
    editor.commands.command(({ tr }) => {
      let offset = $pos.start();
      currentParent.forEach((child) => {
        if (child.type.name === 'homeworkOption') {
          const childCorrect =
            child.attrs.id === optionId
              ? nextCorrect
              : exclusiveChoice
                ? false
                : child.attrs.isCorrect === true;
          tr.setNodeMarkup(offset, undefined, { ...child.attrs, isCorrect: childCorrect });
        }
        offset += child.nodeSize;
      });
      return true;
    });
  };

  return (
    <NodeViewWrapper
      className="hw-option group/option flex items-center gap-2"
      contentEditable={false}
      spellCheck={false}
      data-correct={isCorrect ? 'true' : 'false'}
    >
      {question && isChoiceQuestionType(question.type) ? (
        exclusive ? (
          <Radio
            value={isCorrect ? optionId : ''}
            onValueChange={() => setCorrect(true)}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <RadioItem value={optionId} aria-label={t('markCorrect')} />
          </Radio>
        ) : (
          <Checkbox
            size="s"
            checked={isCorrect}
            aria-label={t('markCorrect')}
            onCheckedChange={(next) => setCorrect(next === true)}
            onPointerDown={(event) => event.stopPropagation()}
          />
        )
      ) : null}
      <textarea
        rows={1}
        className="hw-field [field-sizing:content] min-w-0 flex-1"
        aria-label={label}
        placeholder={label}
        spellCheck={false}
        value={text}
        onChange={(event) => updateAttributes({ text: event.target.value })}
      />
    </NodeViewWrapper>
  );
}
