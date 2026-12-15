import { type MouseEvent, type ReactNode } from 'react';
import { flexRender, type Row, type Table as ReactTable } from '@tanstack/react-table';
import { cn, useMediaQuery } from '@xipkg/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'features.table';
import { fixedColumnStyle, homeworkHeaderLabelClass, homeworkRowHoverClass } from './homeworkTable';

type HomeworkVirtualTableProps<T> = {
  table: ReactTable<T>;
  flexColumnId: string;
  onRowClick?: (row: Row<T>, event: MouseEvent<HTMLTableRowElement>) => void;
  renderBelow?: (row: Row<T>) => ReactNode;
  renderMobile: (row: Row<T>) => ReactNode;
};

const tableWidthClass = 'w-full min-w-[1080px] table-fixed';

export const HomeworkDataTable = <T,>({
  table,
  flexColumnId,
  onRowClick,
  renderBelow,
  renderMobile,
}: HomeworkVirtualTableProps<T>) => {
  const isMobile = useMediaQuery('(max-width: 960px)');
  const rows = table.getRowModel().rows;
  const columns = table.getVisibleLeafColumns();

  const header = isMobile ? null : (
    <Table
      className={cn(tableWidthClass, 'bg-background-page sticky top-0 z-10 !border-spacing-y-0')}
    >
      <colgroup>
        {columns.map((column) => (
          <col
            key={column.id}
            style={fixedColumnStyle(column.id, column.getSize(), flexColumnId)}
          />
        ))}
      </colgroup>
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((headerCell) => {
              const sorted = headerCell.column.getIsSorted();
              return (
                <TableHead
                  key={headerCell.id}
                  style={fixedColumnStyle(headerCell.column.id, headerCell.getSize(), flexColumnId)}
                  aria-sort={
                    sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
                  }
                >
                  <div className="flex h-8 items-center gap-1 justify-self-start">
                    <div className={homeworkHeaderLabelClass}>
                      {headerCell.isPlaceholder
                        ? null
                        : flexRender(headerCell.column.columnDef.header, headerCell.getContext())}
                    </div>
                  </div>
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
    </Table>
  );

  return (
    <div
      className={cn(
        'min-h-0 flex-1 overflow-auto overscroll-contain',
        isMobile ? 'flex flex-col gap-5 pb-4' : 'px-1',
      )}
    >
      {header}
      {rows.map((row) => {
        const below = isMobile ? null : renderBelow?.(row);
        return isMobile ? (
          <div key={row.id}>{renderMobile(row)}</div>
        ) : (
          <div key={row.id} className={cn(below && 'bg-background-surface rounded-2xl')}>
            <Table className={tableWidthClass}>
              <colgroup>
                {columns.map((column) => (
                  <col
                    key={column.id}
                    style={fixedColumnStyle(column.id, column.getSize(), flexColumnId)}
                  />
                ))}
              </colgroup>
              <TableBody>
                <TableRow
                  className={cn(homeworkRowHoverClass, onRowClick && 'cursor-pointer')}
                  onClick={
                    onRowClick
                      ? (event: MouseEvent<HTMLTableRowElement>) => onRowClick(row, event)
                      : undefined
                  }
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cell.column.id === flexColumnId ? 'overflow-hidden' : undefined}
                      style={fixedColumnStyle(cell.column.id, cell.column.getSize(), flexColumnId)}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
                {below}
              </TableBody>
            </Table>
          </div>
        );
      })}
    </div>
  );
};
