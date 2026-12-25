import { useEffect, useState } from "react";
import { dateKey } from "@/lib/dates";

export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Today as `YYYY-MM-DD`, also when the app stays open past midnight. */
export function useToday() {
  const [today, setToday] = useState(() => dateKey());
  useEffect(() => {
    const timer = setInterval(() => setToday(dateKey()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}
