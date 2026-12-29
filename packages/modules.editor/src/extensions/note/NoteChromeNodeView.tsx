import { NodeViewWrapper, useEditorState, type NodeViewProps } from '@tiptap/react';
import { EmojiPickerPopup } from '@xipkg/emojipicker';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { Image, Trash } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useYjsContext } from '../../hooks/useYjsContext';
import { useNoteIcon } from '../../hooks/useNoteIcon';
import { findNoteCover } from '../../note/documentStructure';
import { noteIconOverlapClass, NOTE_STICKERS } from '../../note/stickers';
import { NoteCoverPicker } from '../../ui/components/note/NoteCoverPicker';
import { NoteIconView } from '../../ui/components/note/NoteIconView';
import { NoteTitleField } from '../../ui/components/note/NoteTitleField';
import { useNoteCoverUiStore } from '../../store/noteCoverUiStore';
import { removeEditorCover, setEditorCover } from '../../utils/noteCoverCommands';

const RECENT_EMOJI_KEY = 'sovlium.notes.recent-emojis';

const readRecentEmojis = (): string[] => {
  try {
    const raw = localStorage.getItem(RECENT_EMOJI_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === 'string').slice(0, 16)
      : [];
  } catch {
    return [];
  }
};

const rememberEmoji = (emoji: string) => {
  const next = [emoji, ...readRecentEmojis().filter((item) => item !== emoji)].slice(0, 16);
  try {
    localStorage.setItem(RECENT_EMOJI_KEY, JSON.stringify(next));
  } catch {
    // Недавние эмодзи — только локальное удобство, на сохранение иконки не влияют.
  }
  return next;
};

export const NoteChromeNodeView = ({ editor }: NodeViewProps) => {
  const { t } = useTranslation('editor');
  const { isReadOnly } = useYjsContext();
  const { icon, setIcon } = useNoteIcon();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [recentEmojis, setRecentEmojis] = useState(readRecentEmojis);
  const pickerOpen = useNoteCoverUiStore((state) => state.pickerOpen);
  const setPickerOpen = useNoteCoverUiStore((state) => state.setPickerOpen);
  const hasCover = useEditorState({
    editor,
    selector: ({ editor: current }) => Boolean(findNoteCover(current.state.doc)),
  });

  const actionsPinned = emojiOpen || pickerOpen;
  const actionButtonClass =
    'text-s-base text-text-secondary flex h-8 appearance-none items-center gap-1.5 rounded-lg border-0 bg-background-subtle px-2 hover:bg-background-surface';

  return (
    <NodeViewWrapper
      className="node-noteChrome group/title"
      contentEditable={false}
      data-editor-ignore=""
    >
      <div className="flex flex-col">
        {!hasCover ? <div className="h-[4.5rem]" /> : null}

        <div className="mx-auto flex w-full max-w-[800px] flex-col px-4 sm:px-5">
          {icon ? (
            <div
              className={cn(
                'relative z-10 flex w-fit items-start gap-2',
                hasCover ? noteIconOverlapClass(icon) : 'mt-2',
              )}
            >
              {!isReadOnly ? (
                <button
                  type="button"
                  className="appearance-none border-0 bg-transparent p-0"
                  onClick={() => setEmojiOpen(true)}
                  aria-label={t('cover.changeIcon')}
                >
                  <NoteIconView icon={icon} />
                </button>
              ) : (
                <NoteIconView icon={icon} />
              )}
            </div>
          ) : null}

          {!isReadOnly ? (
            <div
              className={cn(
                'flex min-h-8 items-center gap-1 transition-opacity',
                icon ? 'mt-1' : hasCover ? 'mt-2' : null,
                actionsPinned
                  ? 'opacity-100'
                  : 'opacity-100 md:opacity-0 md:group-focus-within/title:opacity-100 md:group-hover/title:opacity-100',
              )}
            >
              <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cn(actionButtonClass, emojiOpen && 'hover:bg-background-subtle')}
                  >
                    <span aria-hidden>☺</span>
                    {icon ? t('cover.changeIcon') : t('cover.addIcon')}
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-auto overflow-visible rounded-lg border-0 bg-transparent p-0 shadow-none"
                >
                  <EmojiPickerPopup
                    recentEmojis={recentEmojis}
                    stickers={NOTE_STICKERS}
                    className="shadow-[0px_8px_24px_rgba(16,16,16,0.16)]"
                    onEmojiSelect={(emoji) => {
                      setIcon(emoji);
                      setRecentEmojis(rememberEmoji(emoji));
                      setEmojiOpen(false);
                    }}
                    onStickerSelect={(sticker) => {
                      setIcon(sticker.src);
                      setEmojiOpen(false);
                    }}
                  />
                  {icon ? (
                    <button
                      type="button"
                      className="text-s-base text-text-secondary hover:bg-background-surface mt-1 w-full appearance-none rounded-lg border-0 bg-transparent px-2 py-1.5 text-left"
                      onClick={() => {
                        setIcon(null);
                        setEmojiOpen(false);
                      }}
                    >
                      {t('cover.removeIcon')}
                    </button>
                  ) : null}
                </PopoverContent>
              </Popover>

              {editor ? (
                <NoteCoverPicker
                  open={pickerOpen}
                  onOpenChange={setPickerOpen}
                  onSelect={(cover) => setEditorCover(editor, cover)}
                  onRemove={
                    hasCover
                      ? () => {
                          removeEditorCover(editor);
                          setPickerOpen(false);
                        }
                      : undefined
                  }
                >
                  <button type="button" className={actionButtonClass}>
                    <Image className="fill-icon-secondary size-4" />
                    {hasCover ? t('cover.change') : t('cover.add')}
                  </button>
                </NoteCoverPicker>
              ) : null}

              {icon ? (
                <button type="button" className={actionButtonClass} onClick={() => setIcon(null)}>
                  <Trash className="fill-icon-secondary size-4" />
                  {t('cover.removeIcon')}
                </button>
              ) : null}
            </div>
          ) : null}

          <NoteTitleField />
        </div>
      </div>
    </NodeViewWrapper>
  );
};
