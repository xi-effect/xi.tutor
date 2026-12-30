import { NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import { downloadFileRequest, useUploadImage } from 'common.services';
import { downloadEditorSrc, fileToDataUrl } from '../../utils/persistEditorFile';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  useBlockMenuActions,
  useDrawingToggle,
  useNodeActiveBlock,
  useNodeAttribute,
  useProtectedImage,
  useYjsContext,
} from '../../hooks';
import { MediaBlockMenu } from '../media/MediaBlockMenu';
import { PdfViewer } from './PdfViewer';
import { uploadExtractedImage } from '../../utils/uploadExtractedImage';
import { StrokeT } from '../../types';
import { DrawSwitchButton } from '../../ui/components/drawing/DrawSwitchButton';
import { cn } from '@xipkg/utils';
import { useNodeComment } from '../../comments/hooks/useNodeComment';

function isResolvedSrc(src: string) {
  return src.startsWith('blob:') || src.startsWith('http') || src.startsWith('data:');
}

export const PdfNodeView = ({ node, getPos, updateAttributes, selected }: NodeViewProps) => {
  const { t } = useTranslation('editor');
  const { editor, storageToken, isReadOnly } = useYjsContext();
  const getActiveBlock = useNodeActiveBlock(editor, getPos, 'pdf');
  const { insertImage } = useBlockMenuActions(editor, getActiveBlock);
  const { mutateAsync: uploadImage } = useUploadImage();
  const blobUrl = useProtectedImage(node.attrs.src, storageToken);
  const { isDrawing, toggle, close } = useDrawingToggle(editor, getPos);
  const { startComment } = useNodeComment(editor, getPos);

  const handleDownload = () => {
    if (!node.attrs.src) return;
    toast.success(t('media.downloadStarted'));
    downloadEditorSrc(node.attrs.src, node.attrs.fileName || 'document.pdf', storageToken, () => {
      void downloadFileRequest({
        fileId: node.attrs.src,
        fileName: node.attrs.fileName || 'document.pdf',
        token: storageToken,
      });
    });
  };

  const handleExtract = useCallback(
    async (blob: Blob, page: number) => {
      const baseName = (node.attrs.fileName || 'pdf').replace(/\.pdf$/i, '');
      const file = new File([blob], `${baseName}_p${page}.png`, { type: 'image/png' });
      if (!storageToken) {
        insertImage(await fileToDataUrl(file), `${baseName} p.${page}`);
        return;
      }
      const uploadedId = await uploadExtractedImage(file, storageToken, uploadImage);
      if (uploadedId) insertImage(uploadedId, `${baseName} p.${page}`);
    },
    [insertImage, node.attrs.fileName, storageToken, uploadImage],
  );

  const [annotations, setAnnotations] = useNodeAttribute<Record<number, StrokeT[]>>(
    updateAttributes,
    'annotations',
    node.attrs.annotations,
    {},
  );

  return (
    <NodeViewWrapper
      className={cn('group relative my-3', selected && 'rounded-xl ring-2 ring-blue-500')}
      contentEditable={false}
    >
      <div className="bg-background-page border-border-default w-full overflow-hidden rounded-xl border shadow-md">
        {!node.attrs.src || !isResolvedSrc(blobUrl) ? (
          <div className="text-text-disabled flex h-40 items-center justify-center text-sm">
            {t('pdf.loading')}
          </div>
        ) : (
          <PdfViewer
            blobUrl={blobUrl}
            fileName={node.attrs.fileName || ''}
            totalPages={node.attrs.totalPages || 1}
            isReadOnly={isReadOnly}
            onExtractPage={handleExtract}
            annotations={annotations}
            onAnnotationsChange={setAnnotations}
            isDrawingBarOpen={isDrawing}
            closeDrawingBar={close}
          />
        )}
      </div>
      <div
        className={cn(
          'pointer-events-auto absolute top-2 right-2 flex flex-col-reverse gap-1 opacity-100 transition-opacity group-hover:opacity-100 pointer-fine:opacity-0',
          isDrawing && 'pointer-events-none opacity-0 group-hover:opacity-0',
        )}
      >
        <DrawSwitchButton onClick={toggle} />
        <MediaBlockMenu
          editor={editor}
          getActiveBlock={getActiveBlock}
          isReadOnly={isReadOnly}
          onDownload={handleDownload}
          onComment={startComment}
        />
      </div>
    </NodeViewWrapper>
  );
};
