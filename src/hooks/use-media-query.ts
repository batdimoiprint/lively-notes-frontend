import * as React from "react";

export function useMediaQuery(query: string) {
  const [value, setValue] = React.useState(() => window.matchMedia?.(query).matches ?? false);

  React.useEffect(() => {
    function onChange(event: MediaQueryListEvent) {
      setValue(event.matches);
    }

    if (!window.matchMedia) return;
    const result = matchMedia(query);
    result.addEventListener("change", onChange);
    setValue(result.matches);

    return () => result.removeEventListener("change", onChange);
  }, [query]);

  return value;
}
