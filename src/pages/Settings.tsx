import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download, LogOut, RefreshCcw, Shuffle, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PHOTO_KEY, uploadBackgroundImage } from "@/api/backgroundImage";
import { queryClient } from "@/api/queryClient";
import { patchSettings, resetSettings, useSettings } from "@/api/settings";
import { deletePomodoroSound, uploadPomodoroSound, usePomodoroSound } from "@/api/sound";
import Pane from "@/components/Pane";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useMotionPause } from "@/hooks/useMotionPause";
import { usePush } from "@/hooks/usePush";
import { reportError, signOut } from "@/lib/interface";
import { usePreferences, type Effect, type Theme } from "@/lib/preferences";
import { sendTestNotification } from "@/lib/pushNotifications";
import { useInstall, useUpdateReady } from "@/lib/pwa";
import { cn } from "@/lib/utils";
import { DEFAULT_MATRIX_CONFIG, type MatrixConfig } from "@/types/matrixConfig";

const SETTINGS_KEY = ["settings"];
const SOUND_KEY = ["pomodoroSound"];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-7 break-inside-avoid">
      <h3 className="text-primary mb-1.5 font-semibold">{title}</h3>
      <div className="border-b">{children}</div>
    </section>
  );
}

interface RowProps {
  label: string;
  hint?: ReactNode;
  /** The control that the label belongs to. */
  id?: string;
  className?: string;
  children: ReactNode;
}

function Row({ label, hint, id, className, children }: RowProps) {
  return (
    <div
      className={cn(
        "flex min-h-13 flex-wrap items-center justify-between gap-x-4 border-t py-1.5",
        className
      )}
    >
      <div className="min-w-0 flex-1 basis-44">
        {id ? <label htmlFor={id}>{label}</label> : <span>{label}</span>}
        {hint && <p className="muted text-xs [overflow-wrap:anywhere]">{hint}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </div>
  );
}

/** A button that opens the file picker. */
function FileButton({
  label,
  accept,
  pending,
  onFile,
}: {
  label: string;
  accept: string;
  pending: boolean;
  onFile: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        hidden
        type="file"
        accept={accept}
        aria-label={label}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <button className="action" disabled={pending} onClick={() => input.current?.click()}>
        <Upload size={16} />
        {pending ? "uploading…" : "upload"}
      </button>
    </>
  );
}

function Appearance() {
  const { theme, setTheme } = usePreferences();
  return (
    <Group title="appearance">
      <Row label="theme">
        {(["dark", "light"] satisfies Theme[]).map((name) => (
          <button
            key={name}
            className="action px-3"
            aria-pressed={theme === name}
            onClick={() => setTheme(name)}
          >
            {name}
          </button>
        ))}
      </Row>
    </Group>
  );
}

/** Changes show at once and are saved shortly after the last one. */
function useMatrixOptions() {
  const { data } = useSettings();
  const save = useMutation({
    mutationFn: patchSettings,
    onError: reportError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
  });
  const reset = useMutation({
    mutationFn: resetSettings,
    onError: reportError,
    onSuccess: () => queryClient.setQueryData(SETTINGS_KEY, DEFAULT_MATRIX_CONFIG),
    onSettled: () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
  });
  const waiting = useRef<Partial<MatrixConfig>>({});
  const timer = useRef<number>(undefined);
  const { mutate } = save;

  const flush = useRef(() => {
    window.clearTimeout(timer.current);
    const changes = waiting.current;
    waiting.current = {};
    if (Object.keys(changes).length) mutate(changes);
  }).current;
  useEffect(() => flush, [flush]);

  function change(changes: Partial<MatrixConfig>) {
    waiting.current = { ...waiting.current, ...changes };
    void queryClient.cancelQueries({ queryKey: SETTINGS_KEY });
    queryClient.setQueryData<MatrixConfig>(SETTINGS_KEY, (old) => ({
      ...DEFAULT_MATRIX_CONFIG,
      ...old,
      ...changes,
    }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 500);
  }
  return { config: { ...DEFAULT_MATRIX_CONFIG, ...data }, change, reset };
}

function MatrixSlider({
  label,
  value,
  shown = String(value),
  ...props
}: {
  label: string;
  value: number;
  shown?: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const { onChange, ...range } = props;
  return (
    <Row label={label} className="pl-4">
      <Slider
        {...range}
        className="w-40"
        aria-label={label}
        value={[value]}
        onValueChange={([value]) => onChange(value)}
      />
      <span className="muted w-11 text-right text-xs tabular-nums">{shown}</span>
    </Row>
  );
}

function MatrixOptions() {
  const { config, change, reset } = useMatrixOptions();
  // The rain draws every `matrixspeed` ms, so a higher speed is a lower number.
  const speed = 99 - config.matrixspeed;
  const trail = 0.65 - config.trailOpacity;
  return (
    <div className="entry">
      <Row label="rainbow" id="rainbow" className="pl-4">
        <Switch
          id="rainbow"
          checked={config.rainbow}
          onCheckedChange={(rainbow) => change({ rainbow })}
        />
      </Row>
      {config.rainbow ? (
        <MatrixSlider
          label="rainbow speed"
          value={config.rainbowSpeed}
          shown={config.rainbowSpeed.toFixed(2)}
          min={0.01}
          max={0.2}
          step={0.01}
          onChange={(rainbowSpeed) => change({ rainbowSpeed })}
        />
      ) : (
        <Row label="color" id="matrix-color" hint={config.textColor} className="pl-4">
          <input
            id="matrix-color"
            type="color"
            className="h-9 w-14 cursor-pointer bg-transparent"
            value={config.textColor}
            onChange={(event) => change({ textColor: event.target.value })}
          />
        </Row>
      )}
      <MatrixSlider
        label="speed"
        value={speed}
        min={0}
        max={99}
        step={1}
        onChange={(value) => change({ matrixspeed: 99 - value })}
      />
      <MatrixSlider
        label="trail"
        value={trail}
        shown={trail.toFixed(2)}
        min={0.15}
        max={0.5}
        step={0.01}
        onChange={(value) => change({ trailOpacity: Number((0.65 - value).toFixed(2)) })}
      />
      <Row label="matrix options" className="pl-4">
        <button className="action" disabled={reset.isPending} onClick={() => reset.mutate()}>
          <RefreshCcw size={15} />
          reset
        </button>
      </Row>
    </div>
  );
}

function PhotoOptions() {
  const upload = useMutation({
    mutationFn: uploadBackgroundImage,
    onError: reportError,
    onSuccess: (photo) => {
      queryClient.setQueryData(PHOTO_KEY, photo);
      toast.success("photo uploaded");
    },
  });
  return (
    <Row label="photos" className="entry pl-4">
      <button
        className="action"
        onClick={() => void queryClient.invalidateQueries({ queryKey: PHOTO_KEY })}
      >
        <Shuffle size={16} />
        shuffle
      </button>
      <FileButton
        label="background photo"
        accept="image/jpeg,image/png,image/webp"
        pending={upload.isPending}
        onFile={upload.mutate}
      />
    </Row>
  );
}

const EFFECTS: { id: Effect; label: string; hint?: string }[] = [
  { id: "matrix", label: "matrix rain" },
  { id: "photo", label: "photo", hint: "another one every 10 minutes" },
  { id: "snow", label: "snow" },
  { id: "fireworks", label: "fireworks" },
];

function Background() {
  const { effects, setEffect } = usePreferences();
  const pause = useMotionPause();
  return (
    <Group title="background, on this device">
      {EFFECTS.map(({ id, label, hint }) => (
        <div key={id}>
          <Row label={label} id={id} hint={effects[id] && id !== "photo" && pause ? pause : hint}>
            <Switch
              id={id}
              checked={effects[id]}
              onCheckedChange={(checked) => setEffect(id, checked)}
            />
          </Row>
          {id === "matrix" && effects.matrix && <MatrixOptions />}
          {id === "photo" && effects.photo && <PhotoOptions />}
        </div>
      ))}
    </Group>
  );
}

const PUSH_HINTS = {
  unsupported: "this browser cannot show notifications. on an iPhone, install the app first",
  blocked: "blocked for this site in the browser settings",
  off: "calendar reminders do not reach this device",
  on: "calendar reminders reach this device",
};

function Notifications() {
  const { state, change, isPending } = usePush();
  const test = useMutation({
    mutationFn: sendTestNotification,
    onError: reportError,
    onSuccess: (message) => toast.success(message),
  });
  return (
    <Group title="notifications">
      <Row label="reminders" id="reminders" hint={state && PUSH_HINTS[state]}>
        {state === "on" && (
          <button className="action" disabled={test.isPending} onClick={() => test.mutate()}>
            send a test
          </button>
        )}
        <Switch
          id="reminders"
          checked={state === "on"}
          disabled={isPending || (state !== "on" && state !== "off")}
          onCheckedChange={change}
        />
      </Row>
    </Group>
  );
}

function FocusSound() {
  const { data } = usePomodoroSound();
  const options = {
    onError: reportError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: SOUND_KEY }),
  };
  const upload = useMutation({ mutationFn: uploadPomodoroSound, ...options });
  const remove = useMutation({ mutationFn: deletePomodoroSound, ...options });
  const pending = upload.isPending || remove.isPending;
  return (
    <Group title="focus timer">
      <Row label="sound" hint={data ? "your own file" : "two short tones"}>
        {data && (
          <button
            className="action icon"
            aria-label="delete sound"
            disabled={pending}
            onClick={() => remove.mutate()}
          >
            <Trash2 size={16} />
          </button>
        )}
        <FileButton
          label="focus sound"
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac"
          pending={upload.isPending}
          onFile={upload.mutate}
        />
      </Row>
    </Group>
  );
}

function App() {
  const install = useInstall((s) => s.install);
  const update = useUpdateReady();
  const installed = useMediaQuery("(display-mode: standalone)");
  const [leaving, setLeaving] = useState(false);
  return (
    <Group title="app">
      <Row
        label="install"
        hint={
          installed
            ? "installed"
            : install
              ? "opens in its own window, also offline"
              : "use “install app” or “add to home screen” in the browser menu"
        }
      >
        {install && (
          <button className="action" onClick={install}>
            <Download size={16} />
            install
          </button>
        )}
      </Row>
      <Row label="version" hint={new Date(__BUILD_TIME__).toLocaleString()}>
        {update && (
          <button className="action text-primary" onClick={() => location.reload()}>
            <RefreshCcw size={16} />
            update
          </button>
        )}
      </Row>
      <Row label="session" hint="notes that were not sent yet stay on this device">
        <button
          className="action text-destructive"
          disabled={leaving}
          onClick={() => {
            setLeaving(true);
            void signOut();
          }}
        >
          <LogOut size={16} />
          log out
        </button>
      </Row>
    </Group>
  );
}

export default function Settings() {
  return (
    <Pane title="settings" main>
      <div className="scroll px-4 pt-3 pb-6">
        <div className="mx-auto max-w-5xl gap-12 lg:columns-2">
          <Appearance />
          <Background />
          <Notifications />
          <FocusSound />
          <App />
        </div>
      </div>
    </Pane>
  );
}
