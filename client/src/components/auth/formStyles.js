const INPUT_BASE =
  'h-11 w-full rounded-md border-[1.5px] bg-surface px-4 text-sm text-ink placeholder:text-ink-muted transition-[border-color,box-shadow] duration-150 focus:outline-none disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-ink-faint';

export const inputStateClass = (hasError) =>
  hasError
    ? `${INPUT_BASE} border-danger focus:border-danger focus:shadow-focus`
    : `${INPUT_BASE} border-border-input focus:border-brand focus:shadow-focus`;
