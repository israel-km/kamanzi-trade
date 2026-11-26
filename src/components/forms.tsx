"use client";

import { Check, Copy, Loader2, Minus, Plus } from "lucide-react";
import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/format";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const PendingContext = createContext(false);

/**
 * A form wired to a server action that returns { error } or { message }.
 * Shows the result under the form (or as a floating toast) and keeps what the
 * user typed when the server reports an error.
 */
export function ActionForm({
  action,
  children,
  className,
  toast = false,
  resetOnSuccess = false,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  toast?: boolean;
  resetOnSuccess?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [toastState, setToastState] = useState<ActionState | null>(null);

  useEffect(() => {
    if (state.message && resetOnSuccess) formRef.current?.reset();
    if (!toast || !(state.error || state.message)) return;
    setToastState(state);
    const timer = setTimeout(() => setToastState(null), 3500);
    return () => clearTimeout(timer);
  }, [state, toast, resetOnSuccess]);

  return (
    <form
      ref={formRef}
      className={className}
      // `action` makes the form a real POST even before the page's JavaScript has loaded
      // (slow phones), so typed values can never end up in the address bar. Once loaded,
      // onSubmit takes over so the fields keep their values when the server reports an error.
      action={dispatch}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return; // ignore double-clicks while a submission is in flight
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const formData = new FormData(e.currentTarget, submitter);
        startTransition(() => dispatch(formData));
      }}
    >
      <PendingContext value={pending}>{children}</PendingContext>
      {!toast && state.error && (
        <p role="alert" className="notice-error mt-3 animate-fade-up">
          {state.error}
        </p>
      )}
      {!toast && state.message && (
        <p role="status" className="notice-success mt-3 animate-fade-up">
          {state.message}
        </p>
      )}
      {toast && toastState && (
        <div
          role={toastState.error ? "alert" : "status"}
          className={`fixed bottom-20 left-1/2 z-50 w-max max-w-[90vw] animate-toast rounded-full px-4 py-2.5 text-sm font-medium text-white shadow-lg ${
            toastState.error ? "bg-red-600" : "bg-ink"
          }`}
        >
          {toastState.error ?? toastState.message}
        </div>
      )}
    </form>
  );
}

export function SubmitButton({
  children,
  className = "btn btn-primary",
  name,
  value,
  disabled,
  confirm,
}: {
  children: ReactNode;
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
  /** When set, the button must be pressed twice: the first press shows this text. */
  confirm?: string;
}) {
  const inActionForm = useContext(PendingContext);
  const { pending } = useFormStatus();
  const busy = inActionForm || pending;
  const [armed, setArmed] = useState(false);

  return (
    <button
      type="submit"
      name={name}
      value={value}
      className={className}
      disabled={disabled || busy}
      aria-busy={busy}
      onClick={(e) => {
        if (confirm && !armed) {
          e.preventDefault();
          setArmed(true);
          setTimeout(() => setArmed(false), 4000);
        }
      }}
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {armed && confirm ? confirm : children}
    </button>
  );
}

export function QuantityInput({
  name = "quantity",
  defaultValue = 1,
  max,
  submitOnChange = false,
}: {
  name?: string;
  defaultValue?: number;
  max: number;
  submitOnChange?: boolean;
}) {
  const [value, setValue] = useState(defaultValue);
  const ref = useRef<HTMLInputElement>(null);
  const limit = Math.max(1, max);

  function change(next: number) {
    const clamped = Math.min(limit, Math.max(1, next));
    if (clamped === value) return;
    setValue(clamped);
    if (submitOnChange) {
      // Wait for React to write the new value into the input before submitting.
      setTimeout(() => ref.current?.form?.requestSubmit(), 0);
    }
  }

  return (
    <div className="inline-flex items-center rounded-lg border border-neutral-300 bg-white">
      <button
        type="button"
        aria-label="Decrease quantity"
        className="flex size-10 cursor-pointer items-center justify-center rounded-l-lg hover:bg-neutral-100 disabled:opacity-40"
        disabled={value <= 1}
        onClick={() => change(value - 1)}
      >
        <Minus className="size-4" />
      </button>
      <input
        ref={ref}
        name={name}
        value={value}
        readOnly
        aria-label="Quantity"
        className="w-10 border-x border-neutral-300 py-2 text-center text-sm font-semibold focus:outline-none"
      />
      <button
        type="button"
        aria-label="Increase quantity"
        className="flex size-10 cursor-pointer items-center justify-center rounded-r-lg hover:bg-neutral-100 disabled:opacity-40"
        disabled={value >= limit}
        onClick={() => change(value + 1)}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-outline btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard unavailable (e.g. insecure connection): the value is still visible to copy by hand.
        }
      }}
    >
      {copied ? <Check className="size-3.5 text-green-600" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : label}
    </button>
  );
}
