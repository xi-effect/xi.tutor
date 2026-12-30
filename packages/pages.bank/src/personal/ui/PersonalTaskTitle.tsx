import { useState, type RefObject } from 'react';
import { EmojiPickerPopup } from '@xipkg/emojipicker';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { Image } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { PERSONAL_TASK_TITLE_MAX } from '../model/draft';
import { PERSONAL_STICKERS, personalTaskIconOverlapClass } from '../model/stickers';
import type { PersonalCover } from '../model/types';
import { PersonalCoverPicker } from './PersonalCoverPicker';
import { PersonalTaskCover } from './PersonalTaskCover';
import { PersonalTaskIcon } from './PersonalTaskIcon';

const RECENT_EMOJI_KEY = 'sovlium.personal-task.recent-emojis';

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
  localStorage.setItem(RECENT_EMOJI_KEY, JSON.stringify(next));
  return next;
};

type PersonalTaskTitleProps = {
  title: string;
  icon: string | null;
  cover: PersonalCover | null;
  titleId: string;
  titleRef: RefObject<HTMLTextAreaElement | null>;
  titleError: string | null;
  onTitleChange: (title: string) => void;
  onIconChange: (icon: string | null) => void;
  onCoverChange: (cover: PersonalCover | null) => void;
};

export const PersonalTaskTitle = ({
  title,
  icon,
  cover,
  titleId,
  titleRef,
  titleError,
  onTitleChange,
  onIconChange,
  onCoverChange,
}: PersonalTaskTitleProps) => {
  const { t } = useTranslation('mathBank');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [recentEmojis, setRecentEmojis] = useState(readRecentEmojis);

  const actionsPinned = emojiOpen || coverOpen;
  const actionButtonClass =
    'text-s-base text-text-secondary flex h-8 appearance-none items-center gap-1.5 rounded-lg border-0 bg-background-subtle px-2 hover:bg-background-surface';

  return (
    <div className="group/title flex flex-col">
      {cover ? (
        <PersonalTaskCover
          cover={cover}
          editable
          onChange={onCoverChange}
          onReplace={() => setCoverOpen(true)}
          onRemove={() => onCoverChange(null)}
        />
      ) : (
        <div className="h-16" />
      )}

      <div className="mx-auto flex w-full max-w-[800px] flex-col px-4 sm:px-5">
        {icon ? (
          <button
            type="button"
            className={cn(
              'relative z-10 w-fit appearance-none border-0 bg-transparent p-0',
              cover ? personalTaskIconOverlapClass(icon, 'editor') : 'mt-1',
            )}
            onClick={() => setEmojiOpen(true)}
            aria-label={t('personal.cover.changeIcon')}
          >
            <PersonalTaskIcon icon={icon} size="editor" />
          </button>
        ) : null}

        <div
          className={cn(
            'flex min-h-8 items-center gap-1 transition-opacity',
            icon ? 'mt-1' : cover ? 'mt-2' : null,
            actionsPinned
              ? 'opacity-100'
              : 'opacity-0 group-focus-within/title:opacity-100 group-hover/title:opacity-100',
          )}
        >
          <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(actionButtonClass, emojiOpen && 'hover:bg-background-subtle')}
              >
                <span aria-hidden>☺</span>
                {icon ? t('personal.cover.changeIcon') : t('personal.cover.addIcon')}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-auto overflow-visible rounded-lg border-0 bg-transparent p-0 shadow-none"
            >
              <EmojiPickerPopup
                recentEmojis={recentEmojis}
                stickers={PERSONAL_STICKERS}
                className="shadow-[0px_8px_24px_rgba(16,16,16,0.16)]"
                onEmojiSelect={(emoji) => {
                  setRecentEmojis(rememberEmoji(emoji));
                  onIconChange(emoji);
                  setEmojiOpen(false);
                }}
                onStickerSelect={(sticker) => {
                  onIconChange(sticker.src);
                  setEmojiOpen(false);
                }}
              />
              {icon ? (
                <button
                  type="button"
                  className="text-s-base text-text-secondary hover:bg-background-surface mt-1 w-full appearance-none rounded-lg border-0 bg-transparent px-2 py-1.5 text-left"
                  onClick={() => {
                    onIconChange(null);
                    setEmojiOpen(false);
                  }}
                >
                  {t('personal.cover.removeIcon')}
                </button>
              ) : null}
            </PopoverContent>
          </Popover>

          <PersonalCoverPicker
            open={coverOpen}
            onOpenChange={setCoverOpen}
            onSelect={onCoverChange}
            onRemove={
              cover
                ? () => {
                    onCoverChange(null);
                    setCoverOpen(false);
                  }
                : undefined
            }
          >
            <button type="button" className={actionButtonClass}>
              <Image className="fill-icon-secondary size-4" />
              {cover ? t('personal.cover.change') : t('personal.cover.add')}
            </button>
          </PersonalCoverPicker>
        </div>

        <label className="sr-only" htmlFor={titleId}>
          {t('personal.form.title')}
        </label>
        <textarea
          id={titleId}
          ref={titleRef}
          autoFocus
          rows={1}
          maxLength={PERSONAL_TASK_TITLE_MAX}
          value={title}
          placeholder={t('personal.form.titlePlaceholder')}
          className={cn(
            'text-text-primary placeholder:text-text-disabled mt-2 w-full resize-none overflow-hidden bg-transparent text-[32px] leading-tight font-semibold outline-none',
          )}
          onChange={(event) => onTitleChange(event.target.value)}
        />
        {titleError ? <p className="text-text-danger text-xs leading-4">{titleError}</p> : null}
      </div>
    </div>
  );
};
