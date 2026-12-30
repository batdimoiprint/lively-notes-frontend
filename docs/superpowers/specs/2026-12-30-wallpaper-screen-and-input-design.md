# Delta: which monitor, keyboard, and wheel

Status: merged into `2026-12-26-terminal-ui-design.md`, "Two monitors as one wallpaper".

## Touches

"Two monitors as one wallpaper" of that spec, which put the app on the first half of the page.

## Change

- A button in the status line moves the app between the two halves. It shows only at 3840x1080.
- Keyboard and mouse wheel in Wallpaper Engine come from a Windows helper, `wallpaper-input/lively-input.cs`, installed with `install.ps1`. It reads mouse buttons and the wheel, never typed keys: a click on the wallpaper gives it keyboard focus.

## Done when

- At 3840x1080 the button moves the app, dialogs, menus, and the command line to the other half, and the choice survives a reload.
- On the wallpaper, a click and then typing reaches the app, and the wheel scrolls what is under the cursor.
