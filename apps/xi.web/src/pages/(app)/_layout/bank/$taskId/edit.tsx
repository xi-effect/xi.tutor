/* eslint-disable @typescript-eslint/ban-ts-comment */
import { createFileRoute } from '@tanstack/react-router';
import { PersonalTaskEditorPage } from 'pages.bank';

const BankTaskEdit = () => {
  const { taskId } = Route.useParams();
  return <PersonalTaskEditorPage taskId={taskId} />;
};

// @ts-ignore
export const Route = createFileRoute('/(app)/_layout/bank/$taskId/edit')({
  head: () => ({
    meta: [
      {
        title: 'sovlium | Редактирование задания',
      },
    ],
  }),
  component: BankTaskEdit,
});
