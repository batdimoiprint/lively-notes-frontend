import { useEffect, useState } from "react";
import { useMediaQuery } from "./use-media-query";

interface Battery extends EventTarget {
  charging: boolean;
  level: number;
}

/** Why moving backgrounds stand still on this device now, if they do. */
export function useMotionPause() {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const { getBattery } = navigator as { getBattery?: () => Promise<Battery> };
    let battery: Battery | undefined;
    let active = true;
    const update = () => battery && setSaving(!battery.charging || battery.level < 0.6);
    getBattery
      ?.call(navigator)
      .then((found) => {
        if (!active) return;
        battery = found;
        battery.addEventListener("chargingchange", update);
        battery.addEventListener("levelchange", update);
        update();
      })
      .catch(() => undefined);
    return () => {
      active = false;
      battery?.removeEventListener("chargingchange", update);
      battery?.removeEventListener("levelchange", update);
    };
  }, []);

  if (reduced) return "paused: this device asks for less motion";
  if (saving) return "paused: on battery, or charged below 60%";
}
