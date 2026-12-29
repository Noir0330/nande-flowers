"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { nativeValidationMessage } from "@/lib/i18n/admin-errors/nativeValidation";
import { websiteCopy } from "../data/copy";

export function NewsletterForm() {
  const [submitted, setSubmitted] = useState(false);
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
      }}
    >
      <div className="form-control">
        <Input
          id="website-newsletter-email"
          className="input"
          type="email"
          placeholder={websiteCopy.newsletter.email}
          name="email"
          autoComplete="email"
          onInvalid={(event) =>
            event.currentTarget.setCustomValidity(
              nativeValidationMessage(event.currentTarget, "mn"),
            )
          }
          onInput={(event) => event.currentTarget.setCustomValidity("")}
          required
        />
        <label htmlFor="website-newsletter-email" className="floating-label text-xs">
          {websiteCopy.newsletter.email}
        </label>
      </div>
      <div className="align-self-start">
        <Button type="submit" className="button">
          {websiteCopy.newsletter.subscribe}
        </Button>
      </div>
      {submitted ? <p role="status">{websiteCopy.newsletter.thankYou}</p> : null}
    </form>
  );
}
