import { useSyncExternalStore } from 'react';
import { Button } from '@xipkg/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@xipkg/select';
import { Slider } from '@xipkg/slider';
import { useTranslation } from 'react-i18next';
import {
  CAMERA_SPEED_MAX,
  CAMERA_SPEED_MIN,
  bareWheelOwner,
  getCameraPreferences,
  isCameraWheelBehavior,
  resetCameraPreferences,
  subscribeCameraPreferences,
  updateCameraPreferences,
} from 'modules.board/camera';
import { bindingText, getResolvedShortcuts, useShortcutRevision } from 'modules.shortcuts';
import { settingsRowTitleClass } from '../layout/SettingsGroup';

function useCameraPreferences() {
  return useSyncExternalStore(
    subscribeCameraPreferences,
    getCameraPreferences,
    getCameraPreferences,
  );
}

export function CameraControls() {
  const { t } = useTranslation('profile');
  const { t: tShortcuts } = useTranslation('shortcuts');
  const preferences = useCameraPreferences();
  const revision = useShortcutRevision();
  void revision;
  const resolved = getResolvedShortcuts();
  const alternateId =
    preferences.wheelBehavior === 'pan' ? 'board.viewport.wheelZoom' : 'board.viewport.wheelPan';
  const alternate = resolved.find((item) => item.action.id === alternateId);
  const alternateBinding = alternate?.bindings[0];
  const bare = bareWheelOwner(resolved);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex w-full flex-col items-start justify-center gap-4 sm:flex-row sm:items-center">
        <span className={settingsRowTitleClass}>{t('board.wheelAction')}</span>
        <Select
          value={preferences.wheelBehavior}
          onValueChange={(value) => {
            if (isCameraWheelBehavior(value)) updateCameraPreferences({ wheelBehavior: value });
          }}
        >
          <SelectTrigger className="dark:text-text-primary ml-0 w-full sm:ml-auto sm:w-[250px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="pan">{t('board.wheelPan')}</SelectItem>
              <SelectItem value="zoom">{t('board.wheelZoom')}</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <p className="text-text-secondary text-sm leading-5">
        {bare
          ? t('board.wheelBareOverride', { action: tShortcuts(bare.action.titleKey) })
          : alternateBinding
            ? t(
                preferences.wheelBehavior === 'pan' ? 'board.wheelHintZoom' : 'board.wheelHintPan',
                { binding: bindingText(alternateBinding, tShortcuts) },
              )
            : t(
                preferences.wheelBehavior === 'pan'
                  ? 'board.wheelHintZoomOff'
                  : 'board.wheelHintPanOff',
              )}
      </p>
      <p className="text-text-secondary text-sm leading-5">{t('board.wheelTrackpad')}</p>
      <SpeedRow
        label={t('board.zoomSpeed')}
        value={preferences.zoomSpeed}
        onChange={(zoomSpeed) => updateCameraPreferences({ zoomSpeed })}
      />
      <SpeedRow
        label={t('board.panSpeed')}
        value={preferences.panSpeed}
        onChange={(panSpeed) => updateCameraPreferences({ panSpeed })}
      />
      <div>
        <Button type="button" variant="none" size="s" onClick={() => resetCameraPreferences()}>
          {t('board.cameraReset')}
        </Button>
      </div>
    </div>
  );
}

function SpeedRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className={settingsRowTitleClass}>{label}</span>
        <span className="text-text-secondary text-sm tabular-nums">{percent}%</span>
      </div>
      <Slider
        value={[percent]}
        min={CAMERA_SPEED_MIN * 100}
        max={CAMERA_SPEED_MAX * 100}
        step={5}
        onValueChange={(next) => {
          const picked = next[0];
          if (typeof picked === 'number') onChange(picked / 100);
        }}
      />
    </div>
  );
}
