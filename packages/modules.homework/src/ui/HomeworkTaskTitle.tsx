import { useState, type RefObject } from 'react';
import { EmojiPickerPopup } from '@xipkg/emojipicker';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { Image, Trash } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { HOMEWORK_TITLE_MAX, type HomeworkCover } from '../types';
import { HOMEWORK_STICKERS, homeworkTaskIconOverlapClass } from '../model/stickers';
import { HomeworkCoverPicker } from './HomeworkCoverPicker';
import { HomeworkTaskCover } from './HomeworkTaskCover';
import { HomeworkTaskIcon } from './HomeworkTaskIcon';

const RECENT_EMOJI_KEY = 'sovlium.homework.recent-emojis';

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

type HomeworkTaskTitleProps = {
  title: string;
  icon: string | null;
  cover: HomeworkCover | null;
  titleId: string;
  titleRef: RefObject<HTMLTextAreaElement | null>;
  titleError: string | null;
  editable?: boolean;
  onTitleChange: (title: string) => void;
  onIconChange: (icon: string | null) => void;
  onCoverChange: (cover: HomeworkCover | null) => void;
};

export const HomeworkTaskTitle = ({
  title,
  icon,
  cover,
  titleId,
  titleRef,
  titleError,
  editable = true,
  onTitleChange,
  onIconChange,
  onCoverChange,
}: HomeworkTaskTitleProps) => {
  const { t } = useTranslation('homeworkEditor');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [recentEmojis, setRecentEmojis] = useState(readRecentEmojis);

  const actionsPinned = emojiOpen || coverOpen;
  const actionButtonClass =
    'text-s-base text-text-secondary flex h-8 appearance-none items-center gap-1.5 rounded-lg border-0 bg-background-subtle px-2 hover:bg-background-surface';

  return (
    <div className="group/title flex flex-col">
      {cover ? (
        <HomeworkTaskCover
          cover={cover}
          editable={editable}
          onChange={onCoverChange}
          onReplace={() => setCoverOpen(true)}
          onRemove={() => onCoverChange(null)}
        />
      ) : (
        <div className="h-16" />
      )}

      <div className="mx-auto flex w-full max-w-[800px] flex-col px-4 sm:px-5">
        {icon ? (
          <div
            className={cn(
              'relative z-10 flex w-fit items-start gap-2',
              cover ? homeworkTaskIconOverlapClass(icon, 'editor') : 'mt-2',
            )}
          >
            {editable ? (
              <button
                type="button"
                className="appearance-none border-0 bg-transparent p-0"
                onClick={() => setEmojiOpen(true)}
                aria-label={t('cover.changeIcon')}
              >
                <HomeworkTaskIcon icon={icon} size="editor" />
              </button>
            ) : (
              <HomeworkTaskIcon icon={icon} size="editor" />
            )}
          </div>
        ) : null}

        {editable ? (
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
                  {icon ? t('cover.changeIcon') : t('cover.addIcon')}
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-auto overflow-visible rounded-lg border-0 bg-transparent p-0 shadow-none"
              >
                <EmojiPickerPopup
                  recentEmojis={recentEmojis}
                  stickers={HOMEWORK_STICKERS}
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
                    {t('cover.removeIcon')}
                  </button>
                ) : null}
              </PopoverContent>
            </Popover>

            <HomeworkCoverPicker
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
                {cover ? t('cover.change') : t('cover.add')}
              </button>
            </HomeworkCoverPicker>

            {icon ? (
              <button
                type="button"
                className={actionButtonClass}
                onClick={() => onIconChange(null)}
              >
                <Trash className="fill-icon-secondary size-4" />
                {t('cover.removeIcon')}
              </button>
            ) : null}
          </div>
        ) : null}

        <label className="sr-only" htmlFor={titleId}>
          {t('title')}
        </label>
        {editable ? (
          <textarea
            id={titleId}
            ref={titleRef}
            autoFocus
            rows={1}
            maxLength={HOMEWORK_TITLE_MAX}
            value={title}
            placeholder={t('titlePlaceholder')}
            className="text-text-primary placeholder:text-text-disabled mt-4 mb-5 w-full resize-none overflow-hidden bg-transparent text-[32px] leading-tight font-semibold outline-none"
            onChange={(event) => onTitleChange(event.target.value)}
          />
        ) : (
          <h1 className="text-text-primary mt-4 mb-5 text-[32px] leading-tight font-semibold">
            {title || t('titlePlaceholder')}
          </h1>
        )}
        {titleError ? <p className="text-text-danger text-xs leading-4">{titleError}</p> : null}
      </div>
    </div>
  );
};
