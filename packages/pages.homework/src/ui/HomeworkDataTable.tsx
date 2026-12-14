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

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {isMobile ? null : (
        <Table className="xs:rounded-tl-2xl table-fixed rounded-none px-1">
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
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead
                      key={header.id}
                      style={fixedColumnStyle(header.column.id, header.getSize(), flexColumnId)}
                      aria-sort={
                        sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
                      }
                    >
                      <div className="flex h-8 items-center gap-1 justify-self-start">
                        <div className={homeworkHeaderLabelClass}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </div>
                      </div>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
        </Table>
      )}

      <div
        className={cn(
          'min-h-0 flex-1 overflow-auto overscroll-contain',
          isMobile ? 'flex flex-col gap-5 pb-4' : 'px-1',
        )}
      >
        {rows.map((row) =>
          isMobile ? (
            <div key={row.id}>{renderMobile(row)}</div>
          ) : (
            <div key={row.id}>
              <Table className="table-fixed">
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
                        className={cell.column.id === flexColumnId ? 'max-w-0' : undefined}
                        style={fixedColumnStyle(
                          cell.column.id,
                          cell.column.getSize(),
                          flexColumnId,
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableBody>
              </Table>
              {renderBelow?.(row)}
            </div>
          ),
        )}
      </div>
    </div>
  );
};
