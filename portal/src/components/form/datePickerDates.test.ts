import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarDays,
  dateIsAllowed,
  parseDateInput,
  shiftDate,
  shiftMonth,
  todayInUlaanbaatar,
} from "./datePickerDates";

test("manual dates normalize supported formats without shifting time zones", () => {
  for (const input of [
    "2025-01-31",
    "2025/01/31",
    "2025.01.31",
    "20250131",
    "31/01/2025",
    "31.01.2025",
  ]) {
    assert.equal(parseDateInput(input), "2025-01-31");
  }
  assert.equal(parseDateInput("0001-01-01"), "0001-01-01");
  assert.equal(parseDateInput("0099-12-31"), "0099-12-31");
  assert.equal(parseDateInput("2024-02-29"), "2024-02-29");
  for (const input of [
    "",
    "2025-",
    "2025-02-29",
    "2026-04-31",
    "2026-13-01",
    "0000-01-01",
    "2026-01-00",
    "text",
  ])
    assert.equal(parseDateInput(input), null);
});

test("date boundaries are inclusive and either side can be left open", () => {
  assert.equal(dateIsAllowed("2025-01-01", "2025-01-01"), true);
  assert.equal(dateIsAllowed("2026-12-31", undefined, "2026-12-31"), true);
  assert.equal(dateIsAllowed("2024-12-31", "2025-01-01"), false);
  assert.equal(dateIsAllowed("2027-01-01", undefined, "2026-12-31"), false);
  assert.equal(dateIsAllowed("2025-02-29"), false);
});

test("Monday-first calendars and keyboard navigation cross month and year boundaries", () => {
  const days = calendarDays("2026-01");
  assert.equal(days.length, 42);
  assert.deepEqual(days[0], { value: "2025-12-29", day: 29, inMonth: false });
  assert.deepEqual(days[3], { value: "2026-01-01", day: 1, inMonth: true });
  assert.equal(shiftDate("2025-12-31", 1), "2026-01-01");
  assert.equal(shiftDate("2024-03-01", -1), "2024-02-29");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2025-12", 1), "2026-01");
});

test("today uses the Ulaanbaatar date at midnight and year boundaries", () => {
  assert.equal(todayInUlaanbaatar(new Date("2025-12-31T15:59:59Z")), "2025-12-31");
  assert.equal(todayInUlaanbaatar(new Date("2025-12-31T16:00:00Z")), "2026-01-01");
});
