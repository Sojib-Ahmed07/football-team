"use client";

import { useEffect, useState } from "react";

const FORMAT: Intl.DateTimeFormatOptions = {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

/** Formats a date in the viewer's own timezone (the server may run in UTC). */
export function LocalDate({ date }: { date: Date | string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    setText(new Date(date).toLocaleString(undefined, FORMAT));
  }, [date]);
  return <time dateTime={new Date(date).toISOString()}>{text ?? " "}</time>;
}
