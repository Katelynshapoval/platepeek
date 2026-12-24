import { hideToast, useToast } from '../lib/toast';
import { Flower } from './Decoration';

// The message at the bottom. It lets taps through unless it has a button of its own.
export function Toast() {
  const message = useToast();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-5 pb-toast"
    >
      {/* The key restarts the entrance for every new message */}
      {message && (
        <div
          key={message.id}
          className={`flex min-h-13 toast-in items-center gap-2.5 rounded-button border-2 border-cream py-1 pr-4 pl-3 font-extrabold text-milk ${message.failed ? 'bg-brick' : 'bg-green'}`}
        >
          <Flower color={message.failed ? 'cream' : 'peach'} className="size-6 shrink-0" />
          <span>{message.text}</span>
          {message.undo && (
            <button
              type="button"
              className="pointer-events-auto min-h-11 press px-2 underline underline-offset-3 focus-visible:outline-milk"
              onClick={() => {
                void message.undo?.();
                hideToast();
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
