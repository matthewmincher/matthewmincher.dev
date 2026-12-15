import { useEffect, useRef, useState } from "react";
import isEmail from "validator/lib/isEmail";

const ENDPOINT = "https://aw8qcbgsbl.execute-api.eu-west-2.amazonaws.com/api/contact";

type Field = "name" | "email" | "message";
type Values = Record<Field, string>;
type Errors = Partial<Record<Field | "form", string>>;

const EMPTY: Values = { name: "", email: "", message: "" };
const FIELD_ORDER: Field[] = ["name", "email", "message"];

function validate({ email, message }: Values): Errors {
  const errors: Errors = {};
  if (email.trim() === "") {
    errors.email = "Enter your email address so I can reply.";
  } else if (!isEmail(email.trim())) {
    errors.email = "Check your email address. It should look like name@example.com.";
  }
  if (message.trim() === "") {
    errors.message = "Write a message before sending.";
  }
  return errors;
}

const inputClass =
  "box-border w-full rounded-md border bg-white px-3.5 py-3 text-ink";

function borderFor(error?: string) {
  return error ? "border-error shadow-[0_0_0_1px_var(--color-error)]" : "border-field";
}

export default function ContactForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<Values | null>(null);

  const fieldRefs = {
    name: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    message: useRef<HTMLTextAreaElement>(null),
  };
  const statusRef = useRef<HTMLDivElement>(null);
  const focusAfterReset = useRef(false);

  useEffect(() => {
    if (sent) statusRef.current?.focus();
    else if (focusAfterReset.current) {
      focusAfterReset.current = false;
      fieldRefs.name.current?.focus();
    }
  }, [sent]);

  function focusFirstError(found: Errors) {
    const first = FIELD_ORDER.find((f) => found[f]);
    if (first) fieldRefs[first].current?.focus();
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError(found);
      return;
    }

    setSending(true);
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, email: values.email.trim() }),
      });

      if (response.ok) {
        setSent(values);
        return;
      }

      const body = await response.json().catch(() => null);
      const serverErrors: Errors = {};
      for (const key of FIELD_ORDER) {
        const message = body?.errors?.[key]?.[0];
        if (message) serverErrors[key] = message;
      }
      if (Object.keys(serverErrors).length === 0) {
        serverErrors.form = "Something went wrong. Please try again.";
      }
      setErrors(serverErrors);
      focusFirstError(serverErrors);
    } catch {
      setErrors({ form: "Something went wrong. Please try again." });
    } finally {
      setSending(false);
    }
  }

  function sendAnother() {
    focusAfterReset.current = true;
    setValues(EMPTY);
    setErrors({});
    setSent(null);
  }

  if (sent) {
    const name = sent.name.trim();
    return (
      <div
        ref={statusRef}
        role="status"
        tabIndex={-1}
        className="mt-10 max-w-[560px] rounded-md border border-rule p-6"
      >
        <p className="m-0 font-bold">
          {name ? `Thanks, ${name}. Your message is on its way.` : "Thanks."}
        </p>
        <p className="m-0 mt-1.5 text-ink-secondary">I’ll reply to {sent.email.trim()}.</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
          <button type="button" className="button-primary" onClick={sendAnother}>
            Send another message
          </button>
          <a href="/">Back to the homepage</a>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      method="post"
      onSubmit={handleSubmit}
      className="mt-10 flex max-w-[560px] flex-col gap-6"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="font-bold">
          Name <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <input
          ref={fieldRefs.name}
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          className={`${inputClass} ${borderFor(errors.name)}`}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="font-bold">
          Email
        </label>
        {errors.email && (
          <p id="email-error" role="alert" className="m-0 font-bold text-error">
            {errors.email}
          </p>
        )}
        <input
          ref={fieldRefs.email}
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={values.email}
          onChange={handleChange}
          className={`${inputClass} ${borderFor(errors.email)}`}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="message" className="font-bold">
          Message
        </label>
        {errors.message && (
          <p id="message-error" role="alert" className="m-0 font-bold text-error">
            {errors.message}
          </p>
        )}
        <textarea
          ref={fieldRefs.message}
          id="message"
          name="message"
          rows={7}
          value={values.message}
          onChange={handleChange}
          className={`${inputClass} ${borderFor(errors.message)} resize-y`}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={errors.message ? "message-error" : undefined}
        />
      </div>

      {errors.form && (
        <p role="alert" className="m-0 font-bold text-error">
          {errors.form}
        </p>
      )}

      <div>
        <button type="submit" className="button-primary" disabled={sending}>
          Send
        </button>
      </div>
    </form>
  );
}
