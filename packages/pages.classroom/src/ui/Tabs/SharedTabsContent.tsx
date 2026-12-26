import { Tabs } from '@xipkg/tabs';
import { Materials } from '../Materials';
import { Calendar } from '../Calendar';
import { Payments } from '../Payments';
import { ClassroomHomework } from '../Homework/ClassroomHomework';
import { isClassroomMaterialTab } from './useTabNavigation';

interface SharedTabsContentProps {
  currentTab: string;
  onOpenInvoiceModal?: () => void;
  filesUploadOpen?: boolean;
  onFilesUploadOpenChange?: (open: boolean) => void;
  extraContent?: React.ReactNode;
}

export const SharedTabsContent = ({
  currentTab,
  onOpenInvoiceModal,
  filesUploadOpen,
  onFilesUploadOpenChange,
  extraContent,
}: SharedTabsContentProps) => (
  <>
    {isClassroomMaterialTab(currentTab) ? (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Materials
          filesUploadOpen={filesUploadOpen}
          onFilesUploadOpenChange={onFilesUploadOpenChange}
        />
      </div>
    ) : null}

    <Tabs.Content
      className="flex min-h-0 flex-1 flex-col outline-none data-[state=inactive]:hidden"
      value="schedule"
    >
      <Calendar />
    </Tabs.Content>

    <Tabs.Content
      className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain data-[state=inactive]:hidden"
      value="payments"
    >
      <Payments onOpenInvoiceModal={onOpenInvoiceModal} />
    </Tabs.Content>

    <Tabs.Content
      className="flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden"
      value="homework"
    >
      <ClassroomHomework />
    </Tabs.Content>

    {extraContent}
  </>
);
