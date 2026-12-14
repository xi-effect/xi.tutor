import {
  useGetClassroom,
  useGetClassroomStudent,
  useGetRecipientInvoiceByStudent,
  useGetRecipientInvoiceByTutor,
  useStudentById,
  useCurrentUser,
} from 'common.services';
import { Avatar, AvatarFallback, AvatarImage } from '@xipkg/avatar';
import type { NotificationKind } from 'common.types';
import { cn } from '@xipkg/utils';

const CLASSROOM_SCHEDULE_NOTIFICATION_KINDS = new Set<NotificationKind>([
  'single_classroom_event_created_v1',
  'classroom_event_instance_rescheduled_v1',
  'classroom_event_instance_cancelled_v1',
  'persisted_classroom_event_instance_reminder_v1',
  'repeated_classroom_event_instance_reminder_v1',
  'repeating_classroom_event_created_v1',
  'classroom_event_repetition_updated_v1',
  'classroom_event_repetition_cancelled_v1',
]);

const RecipientInvoiceAvatarByTutor = ({ recipientInvoiceId }: { recipientInvoiceId: number }) => {
  const { data: recipientInvoiceDataTutor } = useGetRecipientInvoiceByTutor(recipientInvoiceId);
  const { data: studentData } = useStudentById(
    recipientInvoiceDataTutor?.student_id ?? 0,
    !recipientInvoiceDataTutor?.student_id,
  );

  return (
    <Avatar size={avatarSize}>
      <AvatarImage
        src={`https://api.sovlium.ru/files/users/${recipientInvoiceDataTutor?.student_id}/avatar.webp`}
        alt="user avatar"
      />
      <AvatarFallback size={avatarSize}>
        {studentData?.name?.[0]?.toUpperCase() || ''}
      </AvatarFallback>
    </Avatar>
  );
};

const RecipientInvoiceAvatarByStudent = ({
  recipientInvoiceId,
}: {
  recipientInvoiceId: number;
}) => {
  const { data: recipientInvoiceDataStudent } = useGetRecipientInvoiceByStudent(recipientInvoiceId);

  return (
    <Avatar size={avatarSize}>
      <AvatarImage
        src={`https://api.sovlium.ru/files/users/${recipientInvoiceDataStudent?.tutor_id}/avatar.webp`}
        alt="user avatar"
      />
      <AvatarFallback size={avatarSize}>
        {recipientInvoiceDataStudent?.name?.[0]?.toUpperCase() || ''}
      </AvatarFallback>
    </Avatar>
  );
};

const avatarSize = 'l';

const ClassroomAvatarByStudent = ({ classroomId }: { classroomId: number }) => {
  const { data: classroomDataStudent } = useGetClassroomStudent(classroomId);

  return (
    <Avatar size={avatarSize}>
      <AvatarImage
        src={`https://api.sovlium.ru/files/users/${classroomDataStudent?.tutor_id}/avatar.webp`}
        alt="user avatar"
      />
      <AvatarFallback size={avatarSize}>
        {classroomDataStudent?.name?.[0]?.toUpperCase() || ''}
      </AvatarFallback>
    </Avatar>
  );
};

const ClassroomAvatarByTutor = ({ classroomId }: { classroomId: number }) => {
  const { data: classroomDataTutor } = useGetClassroom(classroomId);

  return (
    <Avatar size={avatarSize}>
      <AvatarImage
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        src={`https://api.sovlium.ru/files/users/${classroomDataTutor?.student_id}/avatar.webp`}
        alt="user avatar"
      />
      <AvatarFallback size={avatarSize}>
        {classroomDataTutor?.name?.[0]?.toUpperCase() || ''}
      </AvatarFallback>
    </Avatar>
  );
};

type UserAvatarPropsT = {
  classroomId?: number;
  recipientInvoiceId?: number;
  kind: NotificationKind;
};

export const NotificationAvatar = ({ classroomId, recipientInvoiceId, kind }: UserAvatarPropsT) => {
  const { data: user } = useCurrentUser();

  if (CLASSROOM_SCHEDULE_NOTIFICATION_KINDS.has(kind)) {
    if (!classroomId) return null;
    const isTutor = user?.default_layout === 'tutor';
    return isTutor ? (
      <ClassroomAvatarByTutor classroomId={classroomId} />
    ) : (
      <ClassroomAvatarByStudent classroomId={classroomId} />
    );
  }

  if (kind === 'classroom_conference_started_v1' || kind === 'enrollment_created_v1') {
    if (!classroomId) return null;
    return <ClassroomAvatarByStudent classroomId={classroomId} />;
  }

  if (kind === 'individual_invitation_accepted_v1' || kind === 'group_invitation_accepted_v1') {
    if (!classroomId) return null;
    return <ClassroomAvatarByTutor classroomId={classroomId} />;
  }

  if (kind === 'recipient_invoice_created_v1') {
    if (!recipientInvoiceId) return null;
    return <RecipientInvoiceAvatarByStudent recipientInvoiceId={recipientInvoiceId} />;
  }

  if (kind === 'student_recipient_invoice_payment_confirmed_v1') {
    if (!recipientInvoiceId) return null;
    return <RecipientInvoiceAvatarByTutor recipientInvoiceId={recipientInvoiceId} />;
  }

  if (kind === 'custom_v1' || kind === 'automatic_payment_canceled_v2') {
    return (
      <div
        className={cn(
          'bg-selection-background flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full',
        )}
        aria-hidden
      >
        <img src="/assets/brand/small-brand.svg" alt="" className="size-12 object-contain" />
      </div>
    );
  }

  return null;
};
