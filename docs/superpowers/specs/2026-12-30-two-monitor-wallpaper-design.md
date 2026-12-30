# Delta: two monitors as one wallpaper

Status: merged into `2026-12-26-terminal-ui-design.md`, "Two monitors as one wallpaper".

## Touches

The "Layout" section of that spec. The desktop layout stretched over both monitors, and the Windows taskbar covered the status line.

## Change

At a viewport of exactly 3840x1080, `body` is 1920 px wide and 48 px short. A `translate` on it makes dialogs, the command line, and toasts use the same box. Only `.effects` is as large as the screen.

## Done when

- At 3840x1080 the status line ends at 1032 px, popups are on the left monitor, and the effects cover both.
- Screenshots at 1920x1080, 1440x900, 2560x1080, 3840x1000, and 390x844 look the same as before the change.
