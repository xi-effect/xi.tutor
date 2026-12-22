export const NearestLessonCardSkeleton = () => (
  <div className="bg-background-surface mr-5 flex w-[calc(100%-1.25rem)] flex-col gap-3 rounded-2xl border-2 border-transparent p-4">
    <div className="bg-background-subtle h-5 w-40 animate-pulse rounded" />
    <div className="flex items-center justify-between">
      <div className="bg-background-subtle h-4 w-28 animate-pulse rounded" />
      <div className="bg-background-subtle h-3 w-8 animate-pulse rounded" />
    </div>
    <div className="flex items-center gap-1.5">
      <div className="bg-background-subtle size-6 shrink-0 animate-pulse rounded-full" />
      <div className="bg-background-subtle h-4 w-32 animate-pulse rounded" />
    </div>
    <div className="bg-background-subtle h-4 w-[70%] animate-pulse rounded" />
    <div className="bg-background-subtle h-3 w-full animate-pulse rounded" />
    <div className="bg-background-subtle h-8 w-full animate-pulse rounded-lg" />
    <div className="bg-background-subtle mx-auto h-4 w-28 animate-pulse rounded" />
  </div>
);
