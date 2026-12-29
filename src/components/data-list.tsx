import type { ReactNode } from "react";

export type Column<T> = { header: string; cell: (row: T) => ReactNode };

type Props<T> = {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
};

/**
 * A table, shown as one card per row below 640px. The roles are explicit because browsers drop
 * table semantics when the display value changes.
 */
export function DataList<T>({ label, columns, rows, rowKey }: Props<T>) {
  return (
    <table role="table" aria-label={label} className="block w-full text-left sm:table">
      <thead role="rowgroup" className="sr-only sm:not-sr-only sm:table-header-group">
        <tr role="row">
          {columns.map(({ header }) => (
            <th
              key={header}
              role="columnheader"
              scope="col"
              className="border-b border-border p-2 text-[13px] font-semibold text-muted-foreground"
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="grid gap-3 sm:table-row-group">
        {rows.map((row) => (
          <tr
            key={rowKey(row)}
            role="row"
            className="grid gap-2 rounded-lg border border-border p-3 sm:table-row"
          >
            {columns.map(({ header, cell }) => (
              <td
                key={header}
                role="cell"
                className="grid grid-cols-[5rem_1fr] items-center gap-2 break-words sm:table-cell sm:border-b sm:border-border sm:p-2"
              >
                <span aria-hidden className="text-[13px] text-muted-foreground sm:hidden">
                  {header}
                </span>
                <div className="min-w-0">{cell(row)}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
