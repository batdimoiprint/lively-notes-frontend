import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Fireworks } from "@fireworks-js/react";
import Snowfall from "react-snowfall";
import { getBackgroundImage, PHOTO_KEY } from "@/api/backgroundImage";
import { useSettings } from "@/api/settings";
import { useMotionPause } from "@/hooks/useMotionPause";
import { usePreferences } from "@/lib/preferences";
import { DEFAULT_MATRIX_CONFIG } from "@/types/matrixConfig";

const FONT = '12px "Noto Sans Tagalog"';
const LETTERS = "ᜀᜁᜂᜃᜄᜅᜆᜇᜈᜉᜊᜋᜌᜎᜏᜐᜑ";
const CELL = 12;

function MatrixRain() {
  const ref = useRef<HTMLCanvasElement>(null);
  const drops = useRef<number[]>([]);
  const theme = usePreferences((s) => s.theme);
  const { data } = useSettings();
  const { rainbow, rainbowSpeed, matrixspeed, textColor, trailOpacity } = {
    ...DEFAULT_MATRIX_CONFIG,
    ...data,
  };

  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("2d")!;
    const background = getComputedStyle(document.documentElement).getPropertyValue("--background");
    let frame = 0;
    let last = 0;
    let hue = 0;

    function draw() {
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
      const columns = Math.ceil(canvas.width / CELL);
      // Start at different heights, so the rain does not fall as one line.
      while (drops.current.length < columns)
        drops.current.push(Math.floor((-Math.random() * canvas.height) / CELL));
      drops.current.length = columns;

      context.globalAlpha = trailOpacity;
      context.fillStyle = background;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalAlpha = 1;
      context.font = FONT;
      context.fillStyle = textColor;
      drops.current.forEach((row, column) => {
        if (rainbow) {
          hue += 0.01;
          const [red, green, blue] = [0, 2, 4].map((phase) =>
            Math.floor(127 * Math.sin(rainbowSpeed * hue + phase) + 128)
          );
          context.fillStyle = `rgb(${red},${green},${blue})`;
        }
        const letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
        context.fillText(letter, column * CELL, row * CELL);
        const ended = row * CELL > canvas.height && Math.random() > 0.975;
        drops.current[column] = ended ? 0 : row + 1;
      });
    }

    // Animation frames stop by themselves while the app is hidden.
    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      if (now - last < matrixspeed) return;
      last = now;
      draw();
    }
    void document.fonts.load(FONT, LETTERS);
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [theme, rainbow, rainbowSpeed, matrixspeed, textColor, trailOpacity]);

  return <canvas ref={ref} />;
}

function Photo() {
  const { data } = useQuery({
    queryKey: PHOTO_KEY,
    queryFn: getBackgroundImage,
    staleTime: Infinity,
    refetchInterval: 10 * 60 * 1000,
  });
  return data?.secure_url ? (
    <img src={data.secure_url} alt="" className="object-cover opacity-50 dark:opacity-30" />
  ) : null;
}

const FULL = { width: "100%", height: "100%" };

/** What was switched on in the settings, behind the panes. */
export default function Effects() {
  const { matrix, photo, snow, fireworks } = usePreferences((s) => s.effects);
  const moving = !useMotionPause();
  return (
    <div className="effects" aria-hidden>
      {matrix && moving && <MatrixRain />}
      {photo && <Photo />}
      {snow && moving && (
        <Snowfall
          color="#dee4fd"
          snowflakeCount={Math.round((window.innerWidth * window.innerHeight) / 4000)}
        />
      )}
      {fireworks && moving && (
        <Fireworks
          style={FULL}
          options={{ opacity: 1, particles: 90, traceSpeed: 4, intensity: 24, lineStyle: "square" }}
        />
      )}
    </div>
  );
}
