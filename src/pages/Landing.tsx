import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { SquareTerminal } from "lucide-react";
import { Login, WakeBackend } from "@/api/auth";
import { isNetworkError } from "@/lib/httpErrors";
import { startSession, useSession } from "@/lib/session";
import { useClock } from "@/hooks/useClock";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export default function Landing() {
  const session = useSession();
  const { state } = useLocation();
  if (session === "in") return <Navigate replace to={state?.from || "/notes"} />;
  if (session === "checking")
    return (
      <main className="empty h-dvh" role="status">
        checking session…
      </main>
    );
  return <SignIn />;
}

function SignIn() {
  const now = useClock();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [lockedUntil, setLockedUntil] = useState(0);
  const wait = Math.max(0, Math.ceil((lockedUntil - now.getTime()) / 1000));
  const blocked = pending || wait > 0;
  useEffect(() => {
    void WakeBackend().catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!blocked) input.current?.focus();
  }, [blocked]);
  async function submit(code: string) {
    if (blocked) return;
    setPending(true);
    try {
      await Login(code);
      startSession();
    } catch (reason) {
      if (isAxiosError(reason) && reason.response?.status === 429) {
        const retry = Number(reason.response.headers["retry-after"]);
        setLockedUntil(Date.now() + (retry > 0 ? retry : 60) * 1000);
      } else
        setError(
          isNetworkError(reason) ? "server unreachable · try again" : "wrong code · try again"
        );
      setValue("");
      setPending(false);
    }
  }
  const hour = now.getHours();
  return (
    <main className="grid h-dvh overflow-y-auto px-5 py-6">
      <section className="border-input bg-card relative m-auto w-full max-w-[400px] rounded-lg border px-4 pt-9 pb-5 sm:px-8 sm:pt-11 sm:pb-7">
        <div className="bg-card text-primary absolute -top-3 left-4 flex items-center gap-2 px-2 font-semibold">
          <SquareTerminal size={19} />
          lively notes
        </div>
        <h1 className="text-[clamp(21px,6vw,28px)] font-semibold tracking-tight">
          good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}
        </h1>
        <time className="muted mt-1 flex flex-wrap gap-x-3 text-[13px]">
          <span>
            {now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </span>
          <span>{now.toLocaleTimeString("en-US", { hour12: true }).toLowerCase()}</span>
        </time>
        <label className="mt-8 mb-2 block" htmlFor="code">
          enter your code
        </label>
        <InputOTP
          ref={input}
          id="code"
          value={value}
          onChange={(code) => {
            setError("");
            setValue(code);
          }}
          maxLength={6}
          inputMode="numeric"
          pattern={REGEXP_ONLY_DIGITS}
          disabled={blocked}
          onComplete={submit}
          autoComplete="one-time-code"
        >
          <InputOTPGroup className="w-full gap-1.5">
            {Array.from({ length: 6 }, (_, i) => (
              <InputOTPSlot key={i} index={i} aria-invalid={!!error} />
            ))}
          </InputOTPGroup>
        </InputOTP>
        <div role="status" className="mt-3 min-h-5 text-xs">
          {pending ? (
            "signing in…"
          ) : wait ? (
            <span className="text-warning">try again in {wait}s</span>
          ) : (
            <span className="text-destructive">{error}</span>
          )}
        </div>
      </section>
    </main>
  );
}
