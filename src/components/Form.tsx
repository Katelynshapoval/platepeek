import { useId, type ComponentProps, type ReactNode } from 'react';

export const LABEL = 'mb-1.5 block font-extrabold';
export const INPUT =
  'placeholder:text-ink/70 border-green bg-milk rounded-field block w-full min-w-0 border-2 px-3.5';

type FieldProps = {
  label: string;
  value: string;
  onValue: (value: string) => void;
  error?: string;
  // A short explanation below the field.
  hint?: string;
  className?: string;
} & Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'className'>;

// A text field with its name above and its error below.
export function Field({ label, value, onValue, error, hint, className = '', ...rest }: FieldProps) {
  const id = useId();
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={LABEL}>{label}</span>
      <input
        autoComplete="off"
        maxLength={160}
        {...rest}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? id : undefined}
        onChange={(event) => onValue(event.target.value)}
        className={`${INPUT} h-13.5`}
      />
      <Below id={id} hint={hint} error={error} />
    </label>
  );
}

// The explanation and the error below a field.
function Below({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  return (
    <>
      {hint && <span className="mt-1.5 block text-sm">{hint}</span>}
      {error && (
        <span id={id} role="alert" className="mt-1.5 block font-extrabold text-brick">
          {error}
        </span>
      )}
    </>
  );
}

type TextAreaProps = {
  label: string;
  value: string;
  onValue: (value: string) => void;
  error?: string;
  hint?: string;
  small?: boolean;
} & Omit<ComponentProps<'textarea'>, 'value' | 'onChange' | 'className'>;

// A larger field for several lines.
export function TextArea({ label, value, onValue, error, hint, small, ...rest }: TextAreaProps) {
  const id = useId();
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <textarea
        maxLength={2000}
        {...rest}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? id : undefined}
        onChange={(event) => onValue(event.target.value)}
        className={`${INPUT} ${small ? 'h-24' : 'h-47'} resize-none py-3 leading-6`}
      />
      <Below id={id} hint={hint} error={error} />
    </label>
  );
}

type ChipsProps<T extends string> = {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | '';
  onValue: (value: T) => void;
  hideLabel?: boolean;
  // Narrow chips fit four in one row.
  narrow?: boolean;
  className?: string;
};

// A row of choices where one is active.
export function Chips<T extends string>({
  label,
  options,
  value,
  onValue,
  hideLabel,
  narrow,
  className = 'flex-wrap',
}: ChipsProps<T>) {
  return (
    <div role="group" aria-label={label}>
      {!hideLabel && <span className={LABEL}>{label}</span>}
      <div className={`flex ${narrow ? 'gap-1.5' : 'gap-2'} ${className}`}>
        {options.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onValue(id)}
            className={`min-h-11.5 shrink-0 press-color rounded-full font-extrabold ${narrow ? 'px-2.5' : 'px-4.25'} ${value === id ? 'bg-green text-milk' : 'bg-leaf'}`}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

type SwitchProps = { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void };

// One line that is switched on or off.
export function Switch({ label, hint, on, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
    >
      <span className="min-w-0">
        <span className="block font-extrabold">{label}</span>
        {hint && <span className="block text-sm">{hint}</span>}
      </span>
      <span
        className={`flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-green p-0.5 transition-colors duration-200 ${on ? 'bg-green' : 'bg-milk'}`}
      >
        <span
          className={`size-6 rounded-full transition-transform duration-200 ease-out motion-reduce:transition-none ${on ? 'translate-x-6 bg-milk' : 'bg-green'}`}
        />
      </span>
    </button>
  );
}

type FormProps = { onSubmit: () => void; className?: string; children: ReactNode };

// Lets the keyboard's Enter key do the same as the main button. The app shows its own error messages.
export function Form({ onSubmit, className, children }: FormProps) {
  return (
    <form
      noValidate
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        onSubmit();
        // A mistake may be out of sight, so the first wrong field gets the focus.
        setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      }}
    >
      {children}
    </form>
  );
}
