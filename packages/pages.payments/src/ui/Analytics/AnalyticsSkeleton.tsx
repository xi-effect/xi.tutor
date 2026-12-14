export const AnalyticsSkeleton = () => (
  <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {Array.from({ length: 3 }).map((_, index) => (
      <div
        key={index}
        className="bg-background-surface flex min-h-[132px] flex-col justify-between rounded-2xl p-5 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)]"
      >
        <div className="bg-background-subtle h-4 w-24 animate-pulse rounded" />
        <div className="bg-background-subtle h-7 w-32 animate-pulse rounded" />
      </div>
    ))}
  </div>
);
