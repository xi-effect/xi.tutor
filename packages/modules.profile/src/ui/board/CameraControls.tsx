import { Button } from '@xipkg/button';
import { useTranslation } from 'react-i18next';
import { PointerDeviceField, resetCameraPreferences } from 'modules.board/camera';

export function CameraControls() {
  const { t } = useTranslation('profile');

  return (
    <div className="flex flex-col gap-4">
      <PointerDeviceField />
      <div>
        <Button type="button" variant="none" size="s" onClick={() => resetCameraPreferences()}>
          {t('board.cameraReset')}
        </Button>
      </div>
    </div>
  );
}
