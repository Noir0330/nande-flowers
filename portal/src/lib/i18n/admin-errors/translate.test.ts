import assert from "node:assert/strict";
import { test } from "node:test";
import { auth, users } from "../../../api/generated/contracts";
import { errorCatalog, errorText } from "./catalog";
import { getErrorMessage } from "./translate";

for (const locale of ["mn", "en", "zh"] as const) {
  test(`${locale}: server details are not exposed and status errors are translated`, () => {
    assert.equal(
      getErrorMessage(new Error("private server exception"), locale),
      errorText(locale, "unexpected"),
    );
    assert.equal(
      getErrorMessage({ status: 500, message: "private" }, locale),
      errorText(locale, "server"),
    );
    assert.equal(getErrorMessage({ status: 401 }, locale), errorText(locale, "unauthorized"));
    assert.equal(
      getErrorMessage({ status: 409, code: "EMAIL_IN_USE" }, locale),
      errorText(locale, "emailInUse"),
    );
    assert.equal(getErrorMessage({ code: "LAST_ADMIN" }, locale), errorText(locale, "lastAdmin"));
  });
  test(`${locale}: login and user validation preserve field identity`, () => {
    const result = auth.loginSchema.safeParse({ email: "invalid", password: "" });
    assert.equal(result.success, false);
    if (!result.success) {
      const message = getErrorMessage(
        { code: "VALIDATION_ERROR", details: result.error.issues },
        locale,
      );
      assert.ok(message.includes(errorText(locale, "email")));
      assert.ok(message.includes(errorText(locale, "password")));
    }
    assert.equal(
      users.roleSettingsUpdateSchema.safeParse({ version: 0, permissions: ["users:create"] })
        .success,
      false,
    );
  });
}
test("all messages have translations with matching placeholders", () => {
  for (const translations of Object.values(errorCatalog)) {
    for (const locale of ["mn", "en", "zh"] as const) {
      assert.ok(translations[locale].trim());
      assert.deepEqual(
        translations[locale].match(/\{\w+\}/g) ?? [],
        translations.en.match(/\{\w+\}/g) ?? [],
      );
    }
  }
});
