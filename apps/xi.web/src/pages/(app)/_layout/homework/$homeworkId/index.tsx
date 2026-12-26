/* eslint-disable @typescript-eslint/ban-ts-comment */
import { createFileRoute } from '@tanstack/react-router';
import { HomeworkEditorPage } from 'pages.homework';
import { z } from 'zod';

const searchSchema = z
  .object({
    classroomId: z.coerce.string().optional(),
    classroomName: z.string().optional(),
    classroomKind: z.enum(['individual', 'group']).optional(),
    fromClassroom: z.coerce.string().optional(),
    mode: z.enum(['review', 'works']).optional(),
    attempt: z.coerce.string().optional(),
  })
  .passthrough();

const HomeworkEditorRoute = () => {
  return <HomeworkEditorPage />;
};

// @ts-ignore
export const Route = createFileRoute('/(app)/_layout/homework/$homeworkId/')({
  head: () => ({
    meta: [
      {
        title: 'sovlium | Домашнее задание',
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => searchSchema.parse(search),
  component: HomeworkEditorRoute,
});
