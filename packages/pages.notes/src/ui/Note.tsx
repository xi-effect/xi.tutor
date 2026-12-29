import { YjsProvider, TiptapEditor, useYjsContext, NoteEditorChromeContext } from 'modules.editor';
import { Header } from './Header';
import { useParams } from '@tanstack/react-router';
import {
  useCurrentUser,
  useGetClassroomMaterial,
  useGetClassroomMaterialStudent,
  useGetClassroomStorageItem,
  useGetClassroomStorageItemStudent,
  useGetMaterial,
  useGetStorageItem,
  useIsClassroomOnPause,
} from 'common.services';
import { LoadingScreen, NotFoundPage } from 'common.ui';
import { useMaterialUpdate } from '../hooks';

const NoteContent = () => {
  const { isSynced, hasSyncError, isReadOnly } = useYjsContext();
  const { classroomId, noteId, materialId } = useParams({ strict: false });
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const isClassroomPaused = useIsClassroomOnPause(classroomId);
  const { update } = useMaterialUpdate();

  const getMaterial = classroomId
    ? isTutor
      ? useGetClassroomMaterial
      : useGetClassroomMaterialStudent
    : useGetMaterial;

  const materialIdValue = noteId ?? materialId;
  if (!materialIdValue) {
    throw new Error('noteId or materialId must be provided');
  }

  const { data: material } = getMaterial({
    classroomId: classroomId || '',
    id: materialIdValue,
    disabled: !materialIdValue,
  });

  if (!isSynced && !hasSyncError) return <LoadingScreen />;

  return (
    <NoteEditorChromeContext.Provider
      value={{
        title: material?.name ?? '',
        canEditTitle: Boolean(isTutor && !isClassroomPaused && !isReadOnly),
        onTitleCommit: async (title) => {
          await update(materialIdValue, { name: title });
        },
      }}
    >
      <div className="bg-background-page relative flex h-full min-h-0 flex-col overflow-auto">
        <Header />
        <div className="flex w-full flex-1 flex-col" data-first-step="note-editor">
          <TiptapEditor />
        </div>
      </div>
    </NoteEditorChromeContext.Provider>
  );
};

export const Note = () => {
  const { classroomId, noteId, materialId } = useParams({ strict: false });
  const { data: user, isLoading: isUserLoading } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const isClassroomPaused = useIsClassroomOnPause(classroomId);

  const getStorageItem = classroomId
    ? isTutor
      ? useGetClassroomStorageItem
      : useGetClassroomStorageItemStudent
    : useGetStorageItem;

  const materialIdValue = noteId ?? materialId;
  if (!materialIdValue) {
    throw new Error('noteId or materialId must be provided');
  }

  const {
    data: storageItem,
    isLoading,
    isError,
  } = getStorageItem({
    classroomId: classroomId || '',
    id: materialIdValue,
    disabled: Boolean(classroomId) && isUserLoading,
  });

  if (isUserLoading || isLoading) return <LoadingScreen />;
  if (isError || !storageItem?.ydoc_id || !storageItem?.content_token) {
    return <NotFoundPage withLogo={false} />;
  }

  return (
    <YjsProvider key={storageItem.ydoc_id} data={storageItem} forceReadOnly={isClassroomPaused}>
      <NoteContent />
    </YjsProvider>
  );
};
