"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm, ValidationError } from "@formspree/react";
import { motion } from "framer-motion";

const FORMSPREE_FORM_ID = "myejbrrq";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

type FieldErrors = {
  name?: string;
  email?: string;
  message?: string;
};

export function CustomerSupport() {
  const [state, handleSubmit, reset] = useForm(FORMSPREE_FORM_ID);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.succeeded) {
      formRef.current?.reset();
    }
  }, [state.succeeded]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state.submitting) return;

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();

    const nextErrors: FieldErrors = {};

    if (!name) {
      nextErrors.name = "Please enter your full name.";
    }

    if (!email) {
      nextErrors.email = "Please enter your email address.";
    } else if (!EMAIL_PATTERN.test(email)) {
      nextErrors.email = "Please enter a valid email address.";
    }

    if (!message) {
      nextErrors.message = "Please enter your message.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    await handleSubmit(event);
  };

  const formErrors =
    !state.succeeded && state.errors !== null
      ? state.errors.getFormErrors()
      : [];
  const hasSubmissionError = formErrors.length > 0;
  const submissionErrorMessage = hasSubmissionError
    ? formErrors
        .map((error) => {
          const message = error.message.trim();
          if (/recaptcha|ajax/i.test(message)) {
            return "Form submissions are currently blocked by Formspree's reCAPTCHA setting. Please disable reCAPTCHA in the form settings or contact support directly.";
          }
          if (/failed to fetch|networkerror|load failed/i.test(message)) {
            return "Unable to reach the support form service. Please check your connection and try again.";
          }
          return message;
        })
        .join(" ")
    : "";

  return (
    <section
      id="support"
      aria-labelledby="customer-support-title"
      className="content-section border-t border-white/[.1] bg-black"
    >
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16 lg:px-12">
        <motion.div
          variants={itemVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.25 }}
        >
          <p className="section-eyebrow">Customer Support</p>
          <h2 id="customer-support-title" className="section-title">
            Contact Us
          </h2>
          <p className="section-copy mt-6 max-w-md">
            Questions about your Roadster reservation, configuration options, or
            payment process? Send our team a message and we will respond to the
            email address you provide.
          </p>
        </motion.div>

        <motion.div
          variants={itemVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.25 }}
          className="border border-white/[.14] bg-white/[.02] p-6 sm:p-8"
        >
          {state.succeeded ? (
            <div role="status" aria-live="polite" className="space-y-5">
              <p className="text-xs font-medium uppercase tracking-[.16em] text-white/55">
                Message Sent
              </p>
              <h3 className="text-2xl font-light tracking-tight text-white">
                Thank you for contacting us.
              </h3>
              <p className="text-sm leading-6 text-white/65">
                Your message has been received. Our customer support team will
                reply to your email address as soon as possible.
              </p>
              <button
                type="button"
                className="cta-button"
                onClick={() => {
                  setFieldErrors({});
                  reset();
                }}
              >
                Send another message
              </button>
            </div>
          ) : (
            <form
              ref={formRef}
              onSubmit={onSubmit}
              noValidate
              className="space-y-6"
              aria-label="Customer support contact form"
            >
              {/* Formspree spam protection honeypot */}
              <input
                type="text"
                name="_gotcha"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <input
                type="hidden"
                name="_subject"
                value="Tesla Roadster — Customer Support Inquiry"
              />

              <div>
                <label
                  htmlFor="support-name"
                  className="block text-xs font-medium uppercase tracking-[.14em] text-white/70"
                >
                  Full Name
                </label>
                <input
                  id="support-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Your full name"
                  disabled={state.submitting}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "support-name-error" : undefined}
                  onChange={() => {
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  className="mt-2 min-h-12 w-full border border-white/[.2] bg-transparent px-4 text-base text-white placeholder:text-white/35 transition-colors focus:border-white disabled:opacity-50"
                />
                {fieldErrors.name && (
                  <p
                    id="support-name-error"
                    role="alert"
                    className="mt-2 text-xs text-white/80"
                  >
                    {fieldErrors.name}
                  </p>
                )}
                <ValidationError
                  prefix="Full Name"
                  field="name"
                  errors={state.errors}
                  className="mt-2 text-xs text-white/80"
                />
              </div>

              <div>
                <label
                  htmlFor="support-email"
                  className="block text-xs font-medium uppercase tracking-[.14em] text-white/70"
                >
                  Email Address
                </label>
                <input
                  id="support-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  disabled={state.submitting}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "support-email-error" : undefined}
                  onChange={() => {
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  className="mt-2 min-h-12 w-full border border-white/[.2] bg-transparent px-4 text-base text-white placeholder:text-white/35 transition-colors focus:border-white disabled:opacity-50"
                />
                {fieldErrors.email && (
                  <p
                    id="support-email-error"
                    role="alert"
                    className="mt-2 text-xs text-white/80"
                  >
                    {fieldErrors.email}
                  </p>
                )}
                <ValidationError
                  prefix="Email Address"
                  field="email"
                  errors={state.errors}
                  className="mt-2 text-xs text-white/80"
                />
              </div>

              <div>
                <label
                  htmlFor="support-message"
                  className="block text-xs font-medium uppercase tracking-[.14em] text-white/70"
                >
                  Message
                </label>
                <textarea
                  id="support-message"
                  name="message"
                  required
                  rows={5}
                  placeholder="How can we help with your Roadster inquiry or reservation?"
                  disabled={state.submitting}
                  aria-invalid={Boolean(fieldErrors.message)}
                  aria-describedby={
                    fieldErrors.message ? "support-message-error" : undefined
                  }
                  onChange={() => {
                    if (fieldErrors.message) {
                      setFieldErrors((prev) => ({ ...prev, message: undefined }));
                    }
                  }}
                  className="mt-2 w-full resize-y border border-white/[.2] bg-transparent px-4 py-3 text-base leading-6 text-white placeholder:text-white/35 transition-colors focus:border-white disabled:opacity-50"
                />
                {fieldErrors.message && (
                  <p
                    id="support-message-error"
                    role="alert"
                    className="mt-2 text-xs text-white/80"
                  >
                    {fieldErrors.message}
                  </p>
                )}
                <ValidationError
                  prefix="Message"
                  field="message"
                  errors={state.errors}
                  className="mt-2 text-xs text-white/80"
                />
              </div>

              {hasSubmissionError && (
                <div
                  role="alert"
                  className="border-l-2 border-white bg-white/[.05] px-4 py-3 text-xs leading-5 text-white/80"
                >
                  {submissionErrorMessage}{" "}
                  <span className="text-white/60">
                    Your details are still saved above.
                  </span>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={state.submitting}
                  className="cta-button cta-button-primary w-full disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {state.submitting ? "Sending..." : "Send Message"}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </section>
  );
}
