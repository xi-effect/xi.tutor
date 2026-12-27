import { FileShape } from './FileShape';
import { Download } from '@xipkg/icons';
import { cn, formatBytesSize } from '@xipkg/utils';
import { downloadFileRequest } from 'common.services';
import { SyntheticEvent, useState } from 'react';
import { useYjsContext } from '../../providers/YjsContext';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';

type FileBadgeProps = {
  shape: FileShape;
};

const fileBadgeSurfaceClass =
  'border-border-default bg-background-surface flex h-full w-full items-center gap-2 rounded-xl border py-2 pr-[14px] pl-3 shadow-md transition';

export const FileBadge = ({ shape }: FileBadgeProps) => {
  const { t } = useTranslation('board');
  const { src: fileId, fileName, fileSize: size, status } = shape.props;
  const { token: yjsToken } = useYjsContext();
  const [isLoading, setIsLoading] = useState(false);

  const handleIconClick = async (e: SyntheticEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isLoading) return;
    setIsLoading(true);
    toast.success(t('file.downloadStarted'), { duration: 5000 });
    await downloadFileRequest({
      fileId,
      fileName,
      token: yjsToken,
    });
    setIsLoading(false);
  };

  if (status === 'offline' || status === 'error') {
    return (
      <div className={fileBadgeSurfaceClass} style={{ pointerEvents: 'none' }}>
        <div className="text-text-disabled flex h-full w-full items-center justify-center">
          <span className="text-xs">
            {status === 'error' ? t('toast.fileUploadFailed') : t('file.noConnection')}
          </span>
        </div>
      </div>
    );
  }

  if (status === 'loading' || !fileId) {
    return (
      <div className={fileBadgeSurfaceClass} style={{ pointerEvents: 'none' }}>
        <div className="text-text-disabled flex h-full w-full items-center justify-center">
          <span className="text-xs">{t('file.loading')}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(fileBadgeSurfaceClass)}
      data-board-interactive-card=""
      style={{ pointerEvents: 'none' }}
    >
      <div
        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center"
        data-board-control=""
        onPointerDown={handleIconClick}
        style={{ pointerEvents: 'auto' }}
      >
        {status === 'uploaded' && <Download className="text-text-secondary h-full w-full" />}
      </div>

      <div className="flex grow flex-col overflow-hidden text-left">
        <p className="text-text-primary truncate leading-[22px] font-medium">{fileName}</p>
        <p className="text-text-primary mt-0.5 text-sm leading-[20px]">{formatBytesSize(size)}</p>
      </div>
    </div>
  );
};
