/* eslint-disable @typescript-eslint/ban-ts-comment */
import { createFileRoute } from '@tanstack/react-router';
import { PersonalTaskEditorPage } from 'pages.bank';

const BankTaskCreate = () => {
  return <PersonalTaskEditorPage />;
};

// @ts-ignore
export const Route = createFileRoute('/(app)/_layout/bank/new')({
  head: () => ({
    meta: [
      {
        title: 'sovlium | Создание задания',
      },
    ],
  }),
  component: BankTaskCreate,
});
