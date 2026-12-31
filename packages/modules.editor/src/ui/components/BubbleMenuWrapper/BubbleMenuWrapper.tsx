import { BubbleMenu } from '@tiptap/react/menus';
import { Editor } from '@tiptap/core';
import { Italic, Bold, Stroke, Underline as UnderlineIcon, Link as LinkIcon } from '@xipkg/icons';
import type { EditorState } from '@tiptap/pm/state';
import { TextSelection } from '@tiptap/pm/state';
import { useTranslation } from 'react-i18next';
import { BubbleButton } from './BubbleButton';
import { TextAlignMenu } from '../TextAlignControl';
import { useEditorActive } from '../../../hooks';
import { CommentPlaceButton, useCommentsUiStore } from '../../../comments';

interface BubbleMenuProps {
  editor: Editor;
  isReadOnly?: boolean;
}

/** Показывать BubbleMenu только при валидной TextSelection внутри textblock (не doc, не блок без inline). */
function isValidTextSelectionForBubbleMenu(state: EditorState): boolean {
  const { doc, selection } = state;

  if (!(selection instanceof TextSelection) || selection.empty) return false;
  const from = selection.from;
  const to = selection.to;

  if (from === 0 || to === 0) return false;
  try {
    const $from = doc.resolve(from);
    const $to = doc.resolve(to);
    return $from.parent.isTextblock && $to.parent.isTextblock;
  } catch {
    return false;
  }
}

export const BubbleMenuWrapper = ({ editor, isReadOnly }: BubbleMenuProps) => {
  const { t } = useTranslation('editor');
  const activeStates = useEditorActive(editor);

  const canShowToolbar = !isReadOnly && editor.isEditable !== false;
  if (!canShowToolbar) return null;

  return (
    <BubbleMenu
      editor={editor}
      className="border-border-default bg-background-surface flex gap-1 rounded-lg border p-2 shadow-lg"
      shouldShow={({ state }) => {
        // пока открыт черновик комментария или панель треда — меню скрыто
        const { draftRange, openThreadId } = useCommentsUiStore.getState();
        if (draftRange || openThreadId) return false;
        return isValidTextSelectionForBubbleMenu(state);
      }}
      options={{
        // top-start: меню начинается у выделенного текста и не заезжает в gutter ручки блока.
        placement: 'top-start',
        offset: 8,
        shift: { padding: 8 },
      }}
    >
      <BubbleButton ariaLabel={t('bubbleMenu.bold')} type="bold" isActive={activeStates.bold}>
        <Bold />
      </BubbleButton>

      <BubbleButton ariaLabel={t('bubbleMenu.italic')} type="italic" isActive={activeStates.italic}>
        <Italic />
      </BubbleButton>

      <BubbleButton
        ariaLabel={t('bubbleMenu.underline')}
        type="underline"
        isActive={activeStates.underline}
      >
        <UnderlineIcon />
      </BubbleButton>

      <BubbleButton ariaLabel={t('bubbleMenu.strike')} type="strike" isActive={activeStates.strike}>
        <Stroke />
      </BubbleButton>

      <BubbleButton ariaLabel={t('bubbleMenu.link')} type="link" isActive={activeStates.link}>
        <LinkIcon />
      </BubbleButton>
      <CommentPlaceButton editor={editor} />
      <span className="bg-border-default mx-0.5 w-px self-stretch" />
      <TextAlignMenu editor={editor} variant="bubble" />
    </BubbleMenu>
  );
};
