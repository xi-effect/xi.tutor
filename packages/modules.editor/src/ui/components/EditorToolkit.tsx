import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useMediaQuery } from '@xipkg/utils';
import { BubbleMenuWrapper } from './BubbleMenuWrapper/BubbleMenuWrapper';
import { DragHandleWrapper } from './DragHandleWrapper';
import { MobileEditorControls } from './MobileEditorControls';
import { Editor } from '@tiptap/core';
import { ImageLinkModal } from './ImageLinkModal';
import { EmbedInsertModal } from './EmbedInsertModal';
import { CloudFilesPicker } from 'pages.materials';
import { useTranslation } from 'react-i18next';
import { useInterfaceStore } from '../../store/interfaceStore';
import { useYjsContext } from '../../hooks';
import { useEditorInstanceId } from '../../context/EditorInstanceContext';
import { useEditorFeatures } from '../../context/EditorFeaturesContext';
import { insertLibraryFileToEditor } from '../../utils/insertLibraryFileToEditor';
import { toast } from 'sonner';
import { insertMathTaskToEditor } from '../../utils/insertMathTaskToEditor';
import { normalizeSelectionAfterDrop } from '../../utils/normalizeSelectionAfterDrop';
import { EDITOR_MOBILE_MEDIA_QUERY } from '../../const/breakpoints';

const MathBankPicker = lazy(() =>
  import('modules.bank/picker').then((module) => ({ default: module.MathBankPicker })),
);

type EditorToolkitProps = {
  editor: Editor;
  isReadOnly: boolean;
};

export const EditorToolkit: React.FC<EditorToolkitProps> = ({ editor, isReadOnly }) => {
  const { t } = useTranslation('editor');
  const isMobile = useMediaQuery(EDITOR_MOBILE_MEDIA_QUERY);
  const [hasMountedDragHandle, setHasMountedDragHandle] = useState(false);
  const initialFixDone = React.useRef(false);
  const { storageItem } = useYjsContext();
  const instanceId = useEditorInstanceId();
  const { mathBank: canUseMathBank } = useEditorFeatures();
  const {
    cloudPickerOpen,
    closeCloudPicker,
    mathBankPickerOpen,
    closeMathBankPicker,
    insertAnchor,
    ownerId,
  } = useInterfaceStore();
  const isActiveInstance = !instanceId || !ownerId || ownerId === instanceId;
  const canUseCloud = Boolean(storageItem.content_token);
  const [mathBankPickerMounted, setMathBankPickerMounted] = useState(false);

  useEffect(() => {
    if (mathBankPickerOpen) {
      setMathBankPickerMounted(true);
    }
  }, [mathBankPickerOpen]);

  const handleDragEnd = useCallback(() => {
    // Сначала нормализуем выделение в след. тике, потом снова показываем BubbleMenu.
    // Так BubbleMenu не читает невалидный selection и не триггерит предупреждение.
    setTimeout(() => {
      normalizeSelectionAfterDrop(editor);
    }, 0);
  }, [editor]);

  // Проверяем, можно ли показывать тулбар
  const canShowToolbar = !isReadOnly && editor.isEditable !== false;

  // Даём appendTransaction шанс починить невалидную selection (напр. после загрузки Yjs)
  React.useEffect(() => {
    if (!editor?.isDestroyed && !initialFixDone.current) {
      initialFixDone.current = true;
      editor.view.dispatch(editor.state.tr);
    }
  }, [editor]);

  // Монтируем DragHandle только один раз при инициализации редактора
  React.useEffect(() => {
    if (editor && !hasMountedDragHandle) {
      setHasMountedDragHandle(true);
    }
  }, [editor, hasMountedDragHandle]);

  return (
    <>
      {/* Монтируем DragHandle только один раз и всегда рендерим, скрывая через CSS */}
      {hasMountedDragHandle && (
        <div
          style={{
            display: canShowToolbar ? 'block' : 'none',
            pointerEvents: canShowToolbar ? 'auto' : 'none',
          }}
        >
          <DragHandleWrapper editor={editor} onDragEnd={handleDragEnd} isReadOnly={isReadOnly} />
        </div>
      )}
      {isMobile && canShowToolbar && <MobileEditorControls editor={editor} />}
      <BubbleMenuWrapper editor={editor} isReadOnly={isReadOnly} />
      {isActiveInstance ? <ImageLinkModal /> : null}
      {isActiveInstance ? <EmbedInsertModal /> : null}
      {isActiveInstance && canUseCloud ? (
        <CloudFilesPicker
          open={cloudPickerOpen}
          onOpenChange={(open) => {
            if (!open) closeCloudPicker();
          }}
          addLabel={t('blockMenu.cloudAddToNote')}
          description={t('blockMenu.cloudFilesDescription')}
          umamiPrefix="editor"
          onSelect={async (file) => {
            try {
              await insertLibraryFileToEditor(
                editor,
                file,
                storageItem.content_token,
                insertAnchor,
              );
            } catch (error) {
              console.error('Ошибка при вставке файла из облака:', error);
            }
          }}
        />
      ) : null}
      {isActiveInstance && canUseMathBank && mathBankPickerMounted ? (
        <Suspense fallback={null}>
          <MathBankPicker
            open={mathBankPickerOpen}
            onOpenChange={(open) => {
              if (!open) closeMathBankPicker();
            }}
            addLabel={t('blockMenu.mathBankAddToNote')}
            description={t('blockMenu.mathBankDescription')}
            umamiPrefix="editor"
            analyticsSource="editor"
            onSelect={async (task) => {
              try {
                const inserted = await insertMathTaskToEditor(editor, task, insertAnchor);
                if (!inserted) toast.error(t('blockMenu.mathBankInsertFailed'));
              } catch (error) {
                console.error('Ошибка при вставке задания в заметку:', error);
                toast.error(t('blockMenu.mathBankInsertFailed'));
              }
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
};
