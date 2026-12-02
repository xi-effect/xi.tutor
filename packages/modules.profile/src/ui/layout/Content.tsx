import { ReactElement } from 'react';
import { Customization } from '../customization';
import { Secure } from '../security';
import { PersonalData } from '../personal-data';
import { Notifications } from '../notifications';
import { SoundAndVideo } from '../sound-and-video';
import { Effects } from '../effects';
import { Board } from '../board';
import { ShortcutSettings } from 'modules.shortcuts';
import { TechnicalReport } from '../report';
import { Schedule } from '../schedule';
import { Tags } from '../tags';
import { SubscriptionSettings } from 'features.subscription';
import { DesktopAbout } from './DesktopAbout';

type ComponentMapT = {
  [key: string]: ReactElement;
};

const componentMap: ComponentMapT = {
  personalInfo: <PersonalData />,
  personalisation: <Customization />,
  schedule: <Schedule />,
  security: <Secure />,
  notifications: <Notifications />,
  soundAndVideo: <SoundAndVideo />,
  effects: <Effects />,
  tags: <Tags />,
  board: <Board />,
  shortcuts: <ShortcutSettings />,
  report: <TechnicalReport />,
  subscription: <SubscriptionSettings />,
  about: <DesktopAbout />,
};

type ContentPropsT = {
  activeQuery: string;
};

export const Content = ({ activeQuery }: ContentPropsT) => {
  const activeItem = componentMap[activeQuery] || <PersonalData />;

  return <div className="flex w-full min-w-0 flex-col gap-10 pb-8">{activeItem}</div>;
};
