import { cn } from '@/lib/utils';

export type BarDatum = {
  key: string;
  label: string;
  value: number;
};

type AnalyticsBarListProps = {
  data: BarDatum[];
  caption: string;
  categoryLabel: string;
  valueLabel: string;
  emptyMessage: string;
  className?: string;
};

/**
 * Single-series horizontal bar chart rendered as a semantic table, so the data
 * stays readable for screen readers and in forced-colors mode without a
 * charting library. Bars share one hue: identity comes from the row label.
 */
export const AnalyticsBarList = ({ data, caption, categoryLabel, valueLabel, emptyMessage, className }: AnalyticsBarListProps) => {
  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  const max = Math.max(...data.map((datum) => datum.value));
  const total = data.reduce((sum, datum) => sum + datum.value, 0);

  return (
    <table className={cn('w-full border-separate border-spacing-y-2 text-sm', className)}>
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{categoryLabel}</th>
          <th scope="col">{valueLabel}</th>
        </tr>
      </thead>
      <tbody>
        {data.map((datum) => {
          const share = total > 0 ? Math.round((datum.value / total) * 100) : 0;
          const width = max > 0 ? Math.max((datum.value / max) * 100, 2) : 0;

          return (
            <tr key={datum.key} className="group" title={`${datum.label}: ${datum.value} (${share}%)`}>
              <th scope="row" className="w-2/5 max-w-0 truncate pr-3 text-left font-normal text-foreground">
                {datum.label}
              </th>
              <td className="p-0">
                <div className="flex items-center gap-3">
                  <div className="relative h-3 flex-1" aria-hidden="true">
                    <div
                      className="h-full rounded-r-sm bg-primary/80 transition-[width,background-color] duration-300 ease-out group-hover:bg-primary motion-reduce:transition-none"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right tabular-nums text-foreground">
                    {datum.value}
                    <span className="ml-1 text-xs text-muted-foreground">{share}%</span>
                  </span>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
