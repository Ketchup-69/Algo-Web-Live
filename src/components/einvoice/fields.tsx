import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Shared look for the e-invoicing tools' form controls, on the site's tokens. */
export const controlClass = cn(
  "h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-base text-fg",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  "disabled:opacity-50",
);

/** A labelled group of radio choices, set as chips. */
export function ChoiceGroup<V extends string>({
  name,
  label,
  hint,
  options,
  value,
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  hint?: string;
  options: readonly { value: V; label: string }[];
  value: V;
  disabled?: boolean;
  onChange: (value: V) => void;
}) {
  return (
    <fieldset disabled={disabled} className="disabled:opacity-50">
      <legend className="text-base font-semibold text-fg">{label}</legend>
      {hint ? <p className="mt-1 text-sm text-fg-muted">{hint}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border px-4 text-base transition-colors",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              option.value === value ? "border-fg bg-bg-subtle font-semibold text-fg" : "border-border-strong bg-surface text-fg hover:bg-bg-subtle",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="size-4 accent-current"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A panel inside a tool. */
export function Panel({ children, className, ...props }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("card p-6 sm:p-8", className)} {...props}>
      {children}
    </div>
  );
}
