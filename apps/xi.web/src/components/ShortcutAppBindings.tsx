import { useNavigate } from '@tanstack/react-router';
import { useShortcutScope } from 'modules.shortcuts';

export function ShortcutAppBindings() {
  const navigate = useNavigate();

  useShortcutScope({
    kind: 'app',
    instanceId: 'app',
    handlers: {
      'app.shortcuts.open': () => {
        void navigate({
          to: '/settings/$section',
          params: { section: 'shortcuts' },
          search: { call: undefined, period: undefined },
        });
        return true;
      },
    },
  });

  return null;
}
