import { useMemo, useRef, type CSSProperties, type MouseEvent } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type Row,
} from '@tanstack/react-table';
import { Button } from '@xipkg/button';
import { InfoCircle } from '@xipkg/icons';
import { UserProfile } from '@xipkg/userprofile';
import { GridVirtualizer } from '@xipkg/gridvirtualizer';
import { useMediaQuery } from '@xipkg/utils';
import { EmptyPaymentsFull, PageEmptyState, pageEmptyIllustrationClass } from 'common.ui';
import { StatusBadge } from 'features.invoice.card';
import { PaymentApproveButton } from 'features.payment.approve';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  formatDate,
} from 'features.table';
import { useGetClassroom, useIsClassroomOnPause, useUserByRole } from 'common.services';
import type { StudentPaymentT } from 'common.types';
import { useTranslation } from 'react-i18next';
import { PaymentsTableSkeleton } from '../PaymentsTableSkeleton';

type AnalyticsInvoicesTableProps = {
  items: StudentPaymentT[];
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  onRetry: () => void;
  onViewInvoice: (payment: StudentPaymentT) => void;
  showApprove?: boolean;
  emptyTitle: string;
  emptyDescription: string;
};

const isInteractiveRowTarget = (target: EventTarget | null) =>
  target instanceof Element &&
  Boolean(target.closest('button, a, input, textarea, select, [role="button"]'));

const AnalyticsStudentCell = ({ studentId }: { studentId: number }) => {
  const { t } = useTranslation('paymentsTable');
  const { data } = useUserByRole('student', studentId);

  return (
    <UserProfile
      size="m"
      userId={studentId}
      text={data?.display_name || t('nameNotFound')}
      src={`https://api.sovlium.ru/files/users/${studentId}/avatar.webp`}
    />
  );
};

const AnalyticsAmountCell = ({ total }: { total: string }) => (
  <>
    <span className="text-text-link text-m-base font-normal">{total} </span>
    <span className="text-text-link text-xs-base font-normal">₽</span>
  </>
);

const fixedColumnStyle = (columnId: string, size: number): CSSProperties | undefined =>
  columnId === 'student_id' ? undefined : { width: size, minWidth: size };

const AnalyticsApproveControl = ({
  payment,
  onViewInvoice,
}: {
  payment: StudentPaymentT;
  onViewInvoice: (payment: StudentPaymentT) => void;
}) => {
  const classroomId = payment.classroom_id;
  const hasClassroom = typeof classroomId === 'number' && classroomId > 0;
  const isInactive = useIsClassroomOnPause(hasClassroom ? classroomId : undefined);
  const classroomQuery = useGetClassroom(classroomId ?? 0, !hasClassroom);
  const confirmDisabled =
    !hasClassroom || isInactive || classroomQuery.isLoading || classroomQuery.isError;

  return (
    <div className="w-fit shrink-0">
      <PaymentApproveButton
        status={payment.status}
        isTutor
        id={payment.id}
        classroomId={classroomId}
        total={payment.total}
        type="table"
        disabled={confirmDisabled}
        onApprovePayment={() => onViewInvoice(payment)}
      />
    </div>
  );
};

const AnalyticsMobileCard = ({
  payment,
  onViewInvoice,
  showApprove,
}: {
  payment: StudentPaymentT;
  onViewInvoice: (payment: StudentPaymentT) => void;
  showApprove: boolean;
}) => {
  const { t } = useTranslation('paymentsTable');
  const { data: student } = useUserByRole('student', payment.student_id);
  const amount = Number(payment.total);

  return (
    <div
      className="bg-background-page flex cursor-pointer flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
      onClick={(event: MouseEvent<HTMLDivElement>) => {
        if (isInteractiveRowTarget(event.target)) return;
        onViewInvoice(payment);
      }}
    >
      <div className="text-s-base text-text-secondary shrink-0 sm:w-24">
        {formatDate(payment.created_at)}
      </div>
      <UserProfile
        text={student?.display_name || t('nameNotFound')}
        size="m"
        userId={payment.student_id}
        classNameText="line-clamp-2 break-words text-text-primary"
        className="h-auto min-w-0 flex-1 overflow-hidden"
        src={`https://api.sovlium.ru/files/users/${payment.student_id}/avatar.webp`}
      />
      <div className="flex flex-wrap items-center gap-3 sm:contents">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h3 className="text-m-base text-text-primary shrink-0 font-medium whitespace-nowrap tabular-nums">
            {Number.isFinite(amount) ? amount : payment.total}&nbsp;₽
          </h3>
          <StatusBadge status={payment.status} withBg className="whitespace-nowrap" />
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {showApprove && (
            <AnalyticsApproveControl payment={payment} onViewInvoice={onViewInvoice} />
          )}
          <Button
            variant="ghost"
            size="s"
            className="text-text-secondary hover:text-text-link h-8 w-8 rounded-full border-none bg-transparent p-0 shadow-none hover:border-transparent hover:bg-transparent focus-visible:ring-0"
            onClick={() => onViewInvoice(payment)}
            aria-label={t('viewInvoiceAria')}
          >
            <InfoCircle className="fill-icon-secondary h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export const AnalyticsInvoicesTable = ({
  items,
  isLoading,
  isError,
  isFetching,
  onRetry,
  onViewInvoice,
  showApprove = false,
  emptyTitle,
  emptyDescription,
}: AnalyticsInvoicesTableProps) => {
  const { t } = useTranslation('payments');
  const { t: tTable } = useTranslation('paymentsTable');
  const isMobile = useMediaQuery('(max-width: 960px)');
  const parentRef = useRef<HTMLDivElement>(null);

  const columns = useMemo<ColumnDef<StudentPaymentT>[]>(
    () => [
      {
        id: 'invoice_info',
        header: '',
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="s"
            className="text-text-secondary hover:text-text-link h-8 w-8 rounded-full border-none bg-transparent p-0 shadow-none hover:border-transparent hover:bg-transparent focus-visible:ring-0"
            onClick={() => onViewInvoice(row.original)}
            aria-label={tTable('viewInvoiceAria')}
          >
            <InfoCircle className="h-5 w-5" />
          </Button>
        ),
        size: 56,
      },
      {
        accessorKey: 'created_at',
        header: tTable('columns.date'),
        cell: ({ row }) => formatDate(row.original.created_at),
        size: 96,
      },
      {
        accessorKey: 'student_id',
        header: tTable('columns.student'),
        cell: ({ row }) => <AnalyticsStudentCell studentId={row.original.student_id} />,
        size: 180,
      },
      {
        accessorKey: 'total',
        header: tTable('columns.amount'),
        cell: ({ row }) => <AnalyticsAmountCell total={row.original.total} />,
        size: 100,
      },
      {
        accessorKey: 'status',
        header: tTable('columns.status'),
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <StatusBadge status={row.original.status} withBg className="whitespace-nowrap" />
            {showApprove && (
              <AnalyticsApproveControl payment={row.original} onViewInvoice={onViewInvoice} />
            )}
          </div>
        ),
        size: showApprove ? 400 : 220,
      },
    ],
    [onViewInvoice, showApprove, tTable],
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isLoading && items.length === 0) {
    return <PaymentsTableSkeleton isMobile={isMobile} />;
  }

  if (isError) {
    return (
      <div className="flex min-h-40 flex-col items-start justify-center gap-3">
        <p className="text-s-base text-text-secondary">{t('analytics.loadErrorDescription')}</p>
        <Button
          type="button"
          variant="none"
          className="bg-background-page hover:bg-background-subtle text-xs-base text-text-primary h-8 rounded-lg px-4 font-medium"
          disabled={isFetching}
          onClick={onRetry}
        >
          {t('analytics.retry')}
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <PageEmptyState
        compact
        className="min-h-[280px] flex-1 py-6"
        title={emptyTitle}
        description={emptyDescription}
        illustration={<EmptyPaymentsFull className={pageEmptyIllustrationClass} />}
      />
    );
  }

  if (isMobile) {
    return (
      <div className="flex flex-col gap-4">
        {items.map((item) => (
          <AnalyticsMobileCard
            key={item.id}
            payment={item}
            onViewInvoice={onViewInvoice}
            showApprove={showApprove}
          />
        ))}
      </div>
    );
  }

  const { rows } = table.getRowModel();
  const columnsMeta = table.getVisibleLeafColumns();

  return (
    <>
      <Table className="xs:rounded-tl-2xl table-fixed rounded-none px-1">
        <colgroup>
          {columnsMeta.map((column) => (
            <col key={column.id} style={fixedColumnStyle(column.id, column.getSize())} />
          ))}
        </colgroup>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead
                  style={fixedColumnStyle(header.column.id, header.getSize())}
                  key={header.id}
                >
                  <div className="flex h-8 items-center gap-1 justify-self-start">
                    <div className="text-gray-60 text-m-base font-medium">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </div>
                  </div>
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
      </Table>
      <div ref={parentRef} className="h-full min-h-0 flex-1 overflow-auto px-1">
        <GridVirtualizer<Row<StudentPaymentT>>
          parentRef={parentRef}
          items={rows}
          isSingleColumn
          defaultRowHeight={50}
          renderItem={(item) => (
            <Table className="table-fixed">
              <colgroup>
                {columnsMeta.map((column) => (
                  <col key={column.id} style={fixedColumnStyle(column.id, column.getSize())} />
                ))}
              </colgroup>
              <TableBody>
                <TableRow
                  className="group cursor-pointer hover:shadow-[0_0_0_1px_var(--xi-gray-30)]"
                  onClick={(event: MouseEvent<HTMLTableRowElement>) => {
                    if (isInteractiveRowTarget(event.target)) return;
                    onViewInvoice(item.original);
                  }}
                >
                  {item.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      style={fixedColumnStyle(cell.column.id, cell.column.getSize())}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          )}
        />
      </div>
    </>
  );
};
