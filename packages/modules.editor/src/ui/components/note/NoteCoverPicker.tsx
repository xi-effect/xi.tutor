import { useState, type ReactNode } from 'react';
import { Button } from '@xipkg/button';
import { Image } from '@xipkg/icons';
import { Input } from '@xipkg/input';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import {
  COVER_GALLERY,
  COVER_GRADIENTS,
  COVER_TEXTURES,
  coverFromLibrary,
  resolveCoverBackground,
  type CoverLibraryItem,
} from '../../../note/coverLibrary';
import type { NoteCover } from '../../../note/types';
import { useYjsContext } from '../../../hooks/useYjsContext';
import { uploadNoteCoverFile } from '../../../utils/uploadNoteCover';
import { checkImageUrl } from '../../../utils/checkImageUrl';
import { toast } from 'sonner';

type NoteCoverPickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (cover: NoteCover) => void;
  onRemove?: () => void;
  children: ReactNode;
};

const TABS = ['gallery', 'upload', 'link'] as const;

const tabButtonClass =
  'text-s-base appearance-none rounded-lg border-0 bg-transparent px-2.5 py-1.5 hover:bg-background-surface';

export const NoteCoverPicker = ({
  open,
  onOpenChange,
  onSelect,
  onRemove,
  children,
}: NoteCoverPickerProps) => {
  const { t } = useTranslation('editor');
  const { storageToken } = useYjsContext();
  const [tab, setTab] = useState<(typeof TABS)[number]>('gallery');
  const [link, setLink] = useState('');
  const [draggingFile, setDraggingFile] = useState(false);
  const [uploading, setUploading] = useState(false);

  const pickLibrary = (item: CoverLibraryItem) => {
    onSelect(coverFromLibrary(item));
    onOpenChange(false);
  };

  const pickFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) {
      return;
    }
    setUploading(true);
    try {
      const url = await uploadNoteCoverFile(file, storageToken);
      if (!url) return;
      onSelect({ kind: 'upload', url, position: 50 });
      onOpenChange(false);
    } finally {
      setUploading(false);
    }
  };

  const applyLink = async () => {
    const url = link.trim();
    if (!url) return;
    const valid = await checkImageUrl(url);
    if (!valid) {
      toast.error(t('upload.invalidLink'));
      return;
    }
    onSelect({ kind: 'link', url, position: 50 });
    onOpenChange(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(440px,calc(100vw-32px))] rounded-2xl border p-4 shadow-[0px_8px_24px_rgba(16,16,16,0.16)]"
        data-editor-ignore=""
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="bg-background-subtle flex gap-1 rounded-xl p-1">
            {TABS.map((item) => (
              <button
                key={item}
                type="button"
                className={cn(
                  tabButtonClass,
                  tab === item
                    ? 'bg-background-surface text-text-primary font-medium shadow-[0px_1px_2px_rgba(16,16,16,0.08)]'
                    : 'text-text-secondary',
                )}
                onClick={() => setTab(item)}
              >
                {t(`cover.${item}`)}
              </button>
            ))}
          </div>
          {onRemove ? (
            <button
              type="button"
              className="text-s-base text-text-secondary hover:bg-background-surface appearance-none rounded-lg border-0 bg-transparent px-2 py-1"
              onClick={onRemove}
            >
              {t('cover.remove')}
            </button>
          ) : null}
        </div>

        {tab === 'gallery' ? (
          <div className="flex max-h-[min(520px,70vh)] flex-col gap-4 overflow-y-auto pr-1">
            <CoverSection
              title={t('cover.gradients')}
              items={COVER_GRADIENTS}
              onPick={pickLibrary}
            />
            <CoverSection
              title={t('cover.galleryItems')}
              items={COVER_GALLERY}
              onPick={pickLibrary}
            />
            <CoverSection title={t('cover.textures')} items={COVER_TEXTURES} onPick={pickLibrary} />
          </div>
        ) : null}

        {tab === 'upload' ? (
          <label
            className={cn(
              'border-border-default text-s-base text-text-secondary hover:bg-background-page flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 text-center',
              draggingFile && 'border-border-focus bg-background-page',
            )}
            onDragOver={(event) => {
              event.preventDefault();
              setDraggingFile(true);
            }}
            onDragLeave={() => setDraggingFile(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDraggingFile(false);
              void pickFile(event.dataTransfer.files[0]);
            }}
          >
            <Image className="fill-icon-secondary size-6" />
            <span className="text-text-primary font-medium">
              {uploading ? t('cover.uploading') : t('cover.uploadHint')}
            </span>
            <span>{t('cover.uploadDrop')}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={(event) => {
                void pickFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
        ) : null}

        {tab === 'link' ? (
          <div className="flex flex-col gap-3">
            <Input
              variant="m"
              value={link}
              placeholder={t('cover.linkPlaceholder')}
              onChange={(event) => setLink(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') {
                  return;
                }
                event.preventDefault();
                void applyLink();
              }}
            />
            <Button type="button" size="s" className="self-end" onClick={() => void applyLink()}>
              {t('cover.applyLink')}
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
};

const CoverSection = ({
  title,
  items,
  onPick,
}: {
  title: string;
  items: CoverLibraryItem[];
  onPick: (item: CoverLibraryItem) => void;
}) => (
  <div className="flex flex-col gap-2">
    <p className="text-text-secondary text-xs font-medium">{title}</p>
    <div className="grid grid-cols-4 gap-2">
      {items.map((item) => {
        const preview = resolveCoverBackground({ kind: item.kind, coverId: item.id, position: 50 });
        return (
          <button
            key={item.id}
            type="button"
            className="border-border-default hover:ring-border-focus h-14 appearance-none overflow-hidden rounded-lg border bg-transparent p-0 hover:ring-2"
            onClick={() => onPick(item)}
            aria-label={item.label}
          >
            {preview.imageUrl ? (
              <img src={preview.imageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="block h-full w-full" style={{ background: preview.background }} />
            )}
          </button>
        );
      })}
    </div>
  </div>
);
