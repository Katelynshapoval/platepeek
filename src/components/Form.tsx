import { useId, type ComponentProps, type ReactNode } from 'react';

const LABEL = 'mb-1.5 block font-extrabold';
const INPUT = 'border-green bg-milk rounded-field block w-full min-w-0 border-2 px-3.5';

type FieldProps = {
  label: string;
  value: string;
  onValue: (value: string) => void;
  error?: string;
  className?: string;
} & Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'className'>;

// A text field with its name above and its error below.
export function Field({ label, value, onValue, error, className = '', ...rest }: FieldProps) {
  const id = useId();
  const errorId = error ? id : undefined;
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={LABEL}>{label}</span>
      <input
        autoComplete="off"
        maxLength={160}
        {...rest}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        onChange={(event) => onValue(event.target.value)}
        className={`${INPUT} h-13.5`}
      />
      {error && (
        <span id={errorId} role="alert" className="mt-1.5 block font-extrabold text-brick">
          {error}
        </span>
      )}
    </label>
  );
}

type TextAreaProps = { label: string; value: string; onValue: (value: string) => void };

// A larger field for several lines.
export function TextArea({ label, value, onValue }: TextAreaProps) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <textarea
        value={value}
        maxLength={2000}
        onChange={(event) => onValue(event.target.value)}
        className={`${INPUT} h-47 resize-none py-3 leading-6`}
      />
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
            className={`min-h-11.5 shrink-0 press rounded-full font-extrabold ${narrow ? 'px-2.5' : 'px-4.25'} ${value === id ? 'bg-green text-milk' : 'bg-leaf'}`}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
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
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}
