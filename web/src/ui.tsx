import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { errorText, type BloodType, type Page, type Schedule } from "./api";

/** The blood group panel of a blood bag label: solid letters for Rh positive, outlined for negative. */
export function BagLabel({ type, size = "medium" }: { type: BloodType; size?: "small" | "medium" | "large" }) {
  const positive = type.endsWith("+");
  return (
    <span className={`bag bag-${size} ${positive ? "bag-pos" : "bag-neg"}`} role="img" aria-label={type}>
      <span className="bag-group" aria-hidden>{type.slice(0, -1)}</span>
      <span className="bag-rh" aria-hidden>{size === "small" ? type.slice(-1).replace("-", "−") : positive ? "Rh positive" : "Rh negative"}</span>
    </span>
  );
}

export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  const reload = useCallback(async () => {
    const call = ++latest.current;
    try {
      const result = await run();
      if (call === latest.current) {
        setData(result);
        setError(undefined);
      }
    } catch (e) {
      if (call === latest.current) setError(errorText(e));
    }
  }, [run]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, reload };
}

export function Loaded<T>({ of, children }: { of: { data?: T; error?: string; reload: () => void }; children: (data: T) => ReactNode }) {
  if (of.error)
    return (
      <div className="notice notice-bad" role="alert">
        {of.error} <button className="link" onClick={of.reload}>Try again</button>
      </div>
    );
  if (of.data === undefined) return <p className="muted">Loading…</p>;
  return <>{children(of.data)}</>;
}

export function Pager({ page, onPage }: { page: Page<unknown>; onPage: (page: number) => void }) {
  if (page.totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="button button-plain" disabled={page.currentPage <= 1} onClick={() => onPage(page.currentPage - 1)}>Previous</button>
      <span>Page {page.currentPage} of {page.totalPages}</span>
      <button className="button button-plain" disabled={page.currentPage >= page.totalPages} onClick={() => onPage(page.currentPage + 1)}>Next</button>
    </nav>
  );
}

export function Field({ label, hint, children, ...input }: { label: string; hint?: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children ? (
        <select id={id} name={input.name} defaultValue={input.defaultValue} required={input.required}>{children}</select>
      ) : (
        <input id={id} required aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      )}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

/** Runs onSubmit with the form's values, blocking double submits and showing any error. */
export function Form({ onSubmit, submit, onCancel, children, className = "" }: {
  onSubmit: (values: Record<string, string>) => Promise<unknown>;
  submit: string;
  onCancel?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError(undefined);
    try {
      await onSubmit(values);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handle} className={className}>
      {children}
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button" disabled={busy}>{busy ? "Sending…" : submit}</button>
        {onCancel && <button type="button" className="button button-plain" onClick={onCancel}>Back</button>}
      </div>
    </form>
  );
}

/** A button that asks once, in place, before doing something that can't be undone. */
export function ConfirmButton({ label, question, yes, onConfirm, plain }: {
  label: string; question: string; yes: string; onConfirm: () => Promise<unknown>; plain?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (!asking) return <button className={`button ${plain ? "button-plain" : ""}`} onClick={() => setAsking(true)}>{label}</button>;

  return (
    <div className="confirm">
      <p>{question}</p>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      <button
        className="button" disabled={busy} autoFocus
        onClick={async () => {
          setBusy(true);
          setError(undefined);
          try {
            await onConfirm();
            setAsking(false);
          } catch (e) {
            setError(errorText(e));
          } finally {
            setBusy(false);
          }
        }}
      >{yes}</button>
      <button className="button button-plain" disabled={busy} onClick={() => setAsking(false)}>Back</button>
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
export const localDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const tomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
};

/** Day and hour, since the API only keeps whole hours. Read the result with `readWhen`. */
export function WhenFields({ initial, dayLabel = "Day" }: { initial?: Date; dayLabel?: string }) {
  const start = initial && initial > new Date() ? initial : tomorrow();
  return (
    <div className="field-row field-when">
      <Field label={dayLabel} name="day" type="date" min={localDay(new Date())} defaultValue={localDay(start)} />
      <Field label="Time" name="hour" defaultValue={pad(start.getHours())}>
        {Array.from({ length: 24 }, (_, h) => <option key={h} value={pad(h)}>{pad(h)}:00</option>)}
      </Field>
    </div>
  );
}
export const readWhen = (values: Record<string, string>) => new Date(`${values.day}T${values.hour}:00`).toISOString();

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
export const formatDay = (iso: string) => dayFormat.format(new Date(iso));
export const formatWhen = (iso: string) => `${formatDay(iso)}, ${timeFormat.format(new Date(iso))}`;
export const units = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;

export function statusText(schedule: Schedule) {
  switch (schedule.status) {
    case "PENDING": return schedule.createdBy === "donor" ? "Waiting for the hospital" : "Waiting for a donor";
    case "APPROVED": return "Confirmed";
    case "COMPLETED": return "Donated";
    case "CANCELLED": return "Cancelled";
    case "REJECTED": return "Closed";
  }
}
