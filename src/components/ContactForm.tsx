import { useState } from "react";
import isEmail from "validator/lib/isEmail";

interface FormData {
  name: string;
  email: string;
  message: string;
}

const fieldClass =
  "block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-xs transition-[border-color,box-shadow] outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 disabled:bg-stone-50 disabled:text-stone-500 aria-invalid:border-red-500 aria-invalid:focus:ring-red-500/15";
const labelClass = "mb-1.5 block text-sm font-medium text-stone-700";
const requiredMarkClass = "ml-0.5 text-emerald-600";
const errorClass = "mt-1.5 text-sm text-red-600";

// Password managers: these attributes stop 1Password (and LastPass/Bitwarden)
// treating the name + email pair as a login form.
const ignorePasswordManagers = {
  "data-1p-ignore": true,
  "data-lpignore": "true",
  "data-bwignore": true,
} as const;

interface FormErrors {
  [key: string]: string;
}

export default function ContactForm() {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    message: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [sending, setSending] = useState(false);

  function handleInputChange(
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const newErrors: FormErrors = {};

    if (!isEmail(formData.email)) {
      newErrors.email = "The email must be a valid email address.";
    }

    if (formData.message.length < 10) {
      newErrors.message = "The message must be at least 10 characters.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setSending(true);

    try {
      const response = await fetch(
        "https://aw8qcbgsbl.execute-api.eu-west-2.amazonaws.com/api/contact",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        },
      );

      if (response.ok) {
        window.location.href = "/contact/sent/";
      } else {
        const params = await response.json();
        if (params.errors) {
          const serverErrors: FormErrors = {};
          for (const key in params.errors) {
            serverErrors[key] = params.errors[key][0];
          }
          setErrors(serverErrors);
        }
      }
    } catch {
      setErrors({ message: "Something went wrong. Please try again." });
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      className="mt-10 mb-16 max-w-2xl"
      method="post"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="name">
            Name
          </label>
          <input
            className={fieldClass}
            id="name"
            type="text"
            name="name"
            autoComplete="name"
            value={formData.name}
            onChange={handleInputChange}
            disabled={sending}
            {...ignorePasswordManagers}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="email">
            Email
            <span className={requiredMarkClass} aria-hidden="true">
              *
            </span>
          </label>
          <input
            className={fieldClass}
            id="email"
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            aria-required="true"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "email-error" : undefined}
            value={formData.email}
            onChange={handleInputChange}
            disabled={sending}
            {...ignorePasswordManagers}
          />
          {errors.email && (
            <p id="email-error" className={errorClass}>
              {errors.email}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="message" className={labelClass}>
          Message
          <span className={requiredMarkClass} aria-hidden="true">
            *
          </span>
        </label>
        <textarea
          className={`${fieldClass} min-h-40 resize-y`}
          id="message"
          name="message"
          rows={6}
          autoComplete="off"
          aria-required="true"
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={errors.message ? "message-error" : undefined}
          value={formData.message}
          onChange={handleInputChange}
          disabled={sending}
          {...ignorePasswordManagers}
        />
        {errors.message && (
          <p id="message-error" className={errorClass}>
            {errors.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={sending}
        aria-busy={sending}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-900 px-7 py-3 font-bold text-stone-100 transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-wait disabled:bg-emerald-700"
      >
        Send
        {sending && (
          <span
            className="size-4 animate-spin rounded-full border-2 border-stone-100 border-t-transparent"
            aria-hidden="true"
          />
        )}
      </button>
    </form>
  );
}
