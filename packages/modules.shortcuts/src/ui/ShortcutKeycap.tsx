export function ShortcutKeycap({ label }: { label: string }) {
  return (
    <kbd className="border-border-default bg-background-surface text-text-primary inline-flex h-6 min-w-6 items-center justify-center rounded-md border px-1.5 font-sans text-xs leading-none">
      {label}
    </kbd>
  );
}
