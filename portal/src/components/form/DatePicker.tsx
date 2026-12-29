"use client";

import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog, Popover } from "radix-ui";
import { type ComponentProps, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  calendarDays,
  dateIsAllowed,
  parseDateInput,
  shiftDate,
  shiftMonth,
  todayInUlaanbaatar,
} from "./datePickerDates";

type DatePickerProps = Omit<
  ComponentProps<typeof Input>,
  "type" | "value" | "defaultValue" | "onChange" | "min" | "max" | "ref"
> & {
  value: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
};

const weekdays = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];
const dayFormatter = new Intl.DateTimeFormat("mn-MN", { dateStyle: "full", timeZone: "UTC" });

export function DatePicker({
  value,
  onValueChange,
  min,
  max,
  className,
  disabled,
  readOnly,
  required,
  onBlur,
  onInvalid,
  onKeyDown,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [viewport, setViewport] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [side, setSide] = useState<"top" | "bottom">("bottom");
  const [text, setText] = useState(value);
  const [touched, setTouched] = useState(false);
  const [today] = useState(() => todayInUlaanbaatar());
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const [focused, setFocused] = useState(value || today);
  const lastValue = useRef(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const calendarRef = useRef<HTMLTableElement>(null);
  const calendarScrollRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const restoreInputFocus = useRef(false);
  const errorId = useId();
  const locked = disabled || readOnly;
  const parsed = parseDateInput(text);
  const error =
    text && !parsed
      ? "Огноог ЖЖЖЖ-СС-ӨӨ хэлбэрээр зөв оруулна уу."
      : parsed && min && parsed < min
        ? `${min}-ээс өмнөх огноо сонгох боломжгүй.`
        : parsed && max && parsed > max
          ? `${max}-ээс хойших огноо сонгох боломжгүй.`
          : required && !text
            ? "Огноо сонгоно уу."
            : "";

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px), (hover: none) and (pointer: coarse)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!open) return;
    const visual = window.visualViewport;
    const update = () => {
      const top = visual?.offsetTop ?? 0;
      const height = visual?.height ?? window.innerHeight;
      setViewport({
        top,
        height,
        left: visual?.offsetLeft ?? 0,
        width: visual?.width ?? window.innerWidth,
      });
      const anchor = inputRef.current?.getBoundingClientRect();
      if (anchor) setSide(anchor.top - top > top + height - anchor.bottom ? "top" : "bottom");
    };
    update();
    visual?.addEventListener("resize", update);
    visual?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update);
    return () => {
      visual?.removeEventListener("resize", update);
      visual?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, [open]);
  useEffect(() => {
    if (value !== lastValue.current) {
      lastValue.current = value;
      setText(value);
      setTouched(false);
    }
  }, [value]);
  useEffect(() => {
    inputRef.current?.setCustomValidity(error);
  }, [error]);

  const choose = (next: string) => {
    restoreInputFocus.current = open;
    lastValue.current = next;
    setText(next);
    setTouched(false);
    onValueChange(next);
    setOpen(false);
  };
  const changeOpen = (next: boolean) => {
    if (next && !locked) {
      const top = window.visualViewport?.offsetTop ?? 0;
      const height = window.visualViewport?.height ?? window.innerHeight;
      const anchor = inputRef.current?.getBoundingClientRect();
      if (anchor) setSide(anchor.top - top > top + height - anchor.bottom ? "top" : "bottom");
      setViewport({
        top,
        height,
        left: window.visualViewport?.offsetLeft ?? 0,
        width: window.visualViewport?.width ?? window.innerWidth,
      });
      if (isMobile) {
        inputRef.current?.blur();
      }
      let start = parsed || value || today;
      if (min && start < min) start = min;
      if (max && start > max) start = max;
      setMonth(start.slice(0, 7));
      setFocused(start);
    }
    setOpen(next && !locked);
  };
  const days = calendarDays(month);
  const year = Number(month.slice(0, 4));
  const currentYear = Number(today.slice(0, 4));
  const firstYear = min ? Number(min.slice(0, 4)) : Math.min(currentYear - 100, year);
  const lastYear = max ? Number(max.slice(0, 4)) : Math.max(currentYear + 20, year);
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const monthAllowed = (candidate: string) =>
    /^\d{4}-(0[1-9]|1[0-2])$/.test(candidate) &&
    candidate >= "0001-01" &&
    candidate <= "9999-12" &&
    (!min || candidate >= min.slice(0, 7)) &&
    (!max || candidate <= max.slice(0, 7));
  const moveMonth = (candidate: string) => {
    if (min && candidate < min.slice(0, 7)) candidate = min.slice(0, 7);
    if (max && candidate > max.slice(0, 7)) candidate = max.slice(0, 7);
    if (calendarScrollRef.current) calendarScrollRef.current.scrollTop = 0;
    setMonth(candidate);
    const firstAllowed = days.find((day) => day.inMonth && dateIsAllowed(day.value, min, max));
    setFocused(
      candidate === month && firstAllowed
        ? firstAllowed.value
        : min?.startsWith(candidate)
          ? min
          : `${candidate}-01`,
    );
  };

  const focusDay = (date: string) => {
    const button = calendarRef.current?.querySelector<HTMLButtonElement>(
      `button[data-date="${date}"]`,
    );
    const scroll = calendarScrollRef.current;
    button?.focus({ preventScroll: true });
    if (!button || !scroll) return;
    const day = button.getBoundingClientRect();
    const body = scroll.getBoundingClientRect();
    const bodyTop = body.top + (calendarRef.current?.tHead?.getBoundingClientRect().height ?? 0);
    if (day.bottom > body.bottom) scroll.scrollTop += day.bottom - body.bottom;
    else if (day.top < bodyTop) scroll.scrollTop -= bodyTop - day.top;
  };
  const focusCalendar = (event: Event) => {
    event.preventDefault();
    requestAnimationFrame(() => focusDay(focused));
  };
  const panel = (
    <>
      <div className="mb-3 flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Өмнөх сар"
          disabled={!monthAllowed(previous)}
          onClick={() => moveMonth(previous)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <select
          aria-label="Он"
          className="h-9 min-w-0 flex-1 rounded-md border border-input bg-popover px-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={year}
          onChange={(event) =>
            moveMonth(`${event.target.value.padStart(4, "0")}-${month.slice(5)}`)
          }
        >
          {Array.from(
            { length: Math.max(0, lastYear - firstYear + 1) },
            (_, index) => firstYear + index,
          ).map((option) => (
            <option key={option} value={option}>
              {option} он
            </option>
          ))}
        </select>
        <select
          aria-label="Сар"
          className="h-9 min-w-0 flex-1 rounded-md border border-input bg-popover px-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={month.slice(5)}
          onChange={(event) => moveMonth(`${month.slice(0, 4)}-${event.target.value}`)}
        >
          {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0")).map(
            (option) => (
              <option
                key={option}
                value={option}
                disabled={!monthAllowed(`${month.slice(0, 4)}-${option}`)}
              >
                {Number(option)}-р сар
              </option>
            ),
          )}
        </select>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Дараагийн сар"
          disabled={!monthAllowed(next)}
          onClick={() => moveMonth(next)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <div
        ref={calendarScrollRef}
        className="min-h-0 scroll-pt-8 overflow-y-auto overscroll-contain"
      >
        <table
          ref={calendarRef}
          className="w-full table-fixed border-collapse"
          aria-label={`${year} оны ${Number(month.slice(5))}-р сар`}
        >
          <thead className="sticky top-0 z-10 bg-popover">
            <tr>
              {weekdays.map((day) => (
                <th
                  key={day}
                  scope="col"
                  className="pb-2 text-center text-xs font-medium text-muted-foreground"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, week) => (
              <tr key={days[week * 7].value}>
                {days.slice(week * 7, week * 7 + 7).map((day) => (
                  <td key={day.value} className="p-0.5">
                    <button
                      type="button"
                      data-date={day.value}
                      aria-label={
                        parseDateInput(day.value)
                          ? dayFormatter.format(new Date(`${day.value}T00:00:00Z`))
                          : String(day.day)
                      }
                      aria-pressed={day.value === value}
                      aria-current={day.value === today ? "date" : undefined}
                      disabled={!dateIsAllowed(day.value, min, max)}
                      tabIndex={day.value === focused ? 0 : -1}
                      className={cn(
                        "flex aspect-square w-full items-center justify-center rounded-lg text-sm tabular-nums outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-25 disabled:hover:bg-transparent",
                        !day.inMonth && "text-muted-foreground/60",
                        isMobile && "min-h-11",
                        day.value === today && "ring-1 ring-primary/40",
                        day.value === value &&
                          "bg-primary font-semibold text-primary-foreground hover:bg-primary",
                      )}
                      onFocus={() => setFocused(day.value)}
                      onClick={() => choose(day.value)}
                      onKeyDown={(event) => {
                        const offsets: Record<string, number> = {
                          ArrowLeft: -1,
                          ArrowRight: 1,
                          ArrowUp: -7,
                          ArrowDown: 7,
                          Home: -(days.indexOf(day) % 7),
                          End: 6 - (days.indexOf(day) % 7),
                        };
                        if (!(event.key in offsets)) return;
                        event.preventDefault();
                        const target = shiftDate(day.value, offsets[event.key]);
                        if (!dateIsAllowed(target, min, max)) return;
                        setFocused(target);
                        setMonth(target.slice(0, 7));
                        requestAnimationFrame(() => focusDay(target));
                      }}
                    >
                      {day.day}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex shrink-0 items-center justify-between border-t pt-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={isMobile ? "h-11 px-3" : undefined}
          disabled={!dateIsAllowed(today, min, max)}
          onClick={() => choose(today)}
        >
          Өнөөдөр
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={isMobile ? "h-11 px-3" : undefined}
          disabled={!text}
          onClick={() => choose("")}
        >
          Цэвэрлэх
        </Button>
      </div>
    </>
  );

  return (
    <div className="w-full min-w-0">
      <Popover.Root open={open && !isMobile} onOpenChange={changeOpen}>
        <Popover.Anchor asChild>
          <div className="relative">
            <Input
              {...props}
              ref={inputRef}
              type="text"
              inputMode="numeric"
              autoComplete={props.autoComplete ?? "off"}
              placeholder={props.placeholder ?? "ЖЖЖЖ-СС-ӨӨ"}
              maxLength={10}
              className={cn("pr-17 tabular-nums", isMobile && "md:text-base", className)}
              disabled={disabled}
              readOnly={readOnly}
              required={required}
              value={text}
              aria-invalid={Boolean(touched && error) || ariaInvalid}
              aria-describedby={
                [describedBy, touched && error ? errorId : null].filter(Boolean).join(" ") ||
                undefined
              }
              onChange={(event) => {
                const raw = event.target.value;
                const date = parseDateInput(raw);
                const nextValue = date && dateIsAllowed(date, min, max) ? date : "";
                setText(raw);
                lastValue.current = nextValue;
                onValueChange(nextValue);
              }}
              onBlur={(event) => {
                setTouched(true);
                if (parsed && !error) setText(parsed);
                onBlur?.(event);
              }}
              onInvalid={(event) => {
                setTouched(true);
                onInvalid?.(event);
                if (!event.defaultPrevented) {
                  event.preventDefault();
                  inputRef.current?.focus({ preventScroll: true });
                }
              }}
              onKeyDown={(event) => {
                onKeyDown?.(event);
                if (event.defaultPrevented) return;
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  changeOpen(true);
                }
                if (event.key === "Enter") {
                  event.preventDefault();
                  setTouched(true);
                  if (parsed && !error) choose(parsed);
                }
              }}
            />
            {text && !locked ? (
              <button
                type="button"
                className="absolute top-1/2 right-9 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                aria-label="Огноо цэвэрлэх"
                onClick={() => {
                  choose("");
                  (isMobile ? triggerRef.current : inputRef.current)?.focus({
                    preventScroll: true,
                  });
                }}
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
            <Popover.Trigger asChild>
              <button
                ref={triggerRef}
                type="button"
                disabled={locked}
                aria-expanded={open}
                aria-label="Календарь нээх"
                className="absolute top-1/2 right-1 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <CalendarDays className="size-4" aria-hidden="true" />
              </button>
            </Popover.Trigger>
          </div>
        </Popover.Anchor>
        {!isMobile ? (
          <Popover.Portal>
            <Popover.Content
              align="start"
              side={side}
              sideOffset={6}
              collisionPadding={12}
              aria-label="Огноо сонгох"
              className="z-[100] flex max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-xl border bg-popover p-3 text-popover-foreground shadow-xl outline-none"
              onOpenAutoFocus={focusCalendar}
              onCloseAutoFocus={(event) => {
                if (restoreInputFocus.current) {
                  event.preventDefault();
                  inputRef.current?.focus({ preventScroll: true });
                }
                restoreInputFocus.current = false;
              }}
            >
              {panel}
            </Popover.Content>
          </Popover.Portal>
        ) : null}
      </Popover.Root>
      <Dialog.Root open={open && isMobile} onOpenChange={changeOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[110] bg-black/40" />
          <Dialog.Content
            aria-label="Огноо сонгох"
            className="fixed z-[111] flex -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border bg-popover p-3 text-popover-foreground shadow-2xl outline-none"
            style={{
              left: viewport.left + viewport.width / 2,
              width: Math.min(384, Math.max(0, viewport.width - 24)),
              top: viewport.top + viewport.height / 2,
              maxHeight: Math.max(0, viewport.height - 24),
            }}
            onOpenAutoFocus={focusCalendar}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              triggerRef.current?.focus({ preventScroll: true });
              restoreInputFocus.current = false;
            }}
          >
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <Dialog.Title className="text-sm font-semibold">Огноо сонгох</Dialog.Title>
              <Dialog.Description className="sr-only">
                Он, сараа сонгоод өдрөө дарна уу.
              </Dialog.Description>
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Календарь хаах">
                  <X aria-hidden="true" />
                </Button>
              </Dialog.Close>
            </div>
            {panel}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {touched && error ? (
        <p id={errorId} className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
