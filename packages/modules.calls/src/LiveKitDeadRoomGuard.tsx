import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useCallsNavigation, useCallsSession, useRoom } from '@xipkg/calls-providers';
import { guardRoomConnect } from './guardRoomConnect';

export function LiveKitDeadRoomGuard() {
  const { room } = useRoom();
  const navigation = useCallsNavigation();
  const { clearConferenceUiState } = useCallsSession();
  const { t } = useTranslation('calls');
  const onMissing = useRef<() => void>(() => {});
  onMissing.current = () => {
    clearConferenceUiState();
    // На странице звонка LiveKitProvider сам вернёт в кабинет при сбросе токена.
    // На доске остаёмся на месте и убираем только фоновый звонок.
    if (!navigation.pathnameIncludes('/call/') && navigation.search.call) {
      navigation.clearCallSearchParam();
    }
    toast.error(t('roomUnavailable'), { id: 'call-room-unavailable' });
  };

  useEffect(() => guardRoomConnect(room, () => onMissing.current()), [room]);
  return null;
}
