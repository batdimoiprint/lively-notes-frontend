# Terminal UI, PWA, realtime, and vault view

## Goal

Lively Notes looks and works like a calm modern terminal, on a phone first and on a desktop too. It opens offline, shows changes from other devices as they happen, and never loses typed text. The memory vault can be read inside the app.

## Scope

Milestone 1 builds the shell, login, notes with sections and search, quick note, todos, vault, command line, settings, realtime, offline use, and the installable app. The calendar, jobs, pictures, and focus (Pomodoro and time blocks) views move into the new shell with the new colors and keep working as they are. Milestone 2 redesigns those.

Nothing the app can do today is lost. Accepted decisions that stay: single-file build, React Query for server data, Zustand for state on the device, shadcn/ui components.

## Layout

### Look

- Dark by default, with a light theme. JetBrains Mono everywhere, 14 px for interface text and at least 16 px in phone inputs, line height 1.5 or more for reading.
- Panes like tmux: a 1 px rounded border with the title set into the top edge, small gaps between panes. The focused pane has an accent border. Panes that are not focused are not dimmed.
- Colors come from the owner's desktop theme:

| Role                                  | Dark                                       |
| ------------------------------------- | ------------------------------------------ |
| Page, pane, raised, hover             | `#070a0c`, `#0b0f12`, `#151d22`, `#1e2930` |
| Border, strong border                 | `#1e2930`, `#2b3942`                       |
| Text, secondary text                  | `#e2f5f5`, `#9ab4be`                       |
| Accent: focus, selection, links, live | `#00dfc8`                                  |
| Pending, conflict                     | `#facc15`                                  |
| Offline, warning                      | `#fe7115`                                  |
| Error, delete                         | `#eb420b`, lighter where it is small text  |
| Extra: `#f472b6`, `#38bdf8`           | tags and syntax only                       |

- The light theme uses the same hues, darkened until text passes WCAG AA.
- Lines are CSS borders. The web font has Latin letters and few symbols, so icons come from lucide and box-drawing characters are not used.
- No boot sequences, fake output, scanlines, glow, blinking cursors, or typing animations.

### Phone, below 768 px

- Top line: the location, for example `~/notes/school`, the connection state, and the `:` button.
- Bottom bar: notes, todos, calendar, jobs, more. `more` opens a sheet with vault, pictures, focus, settings, and install when the browser offers it.
- One pane fills the screen and scrolls. Opening a note, a vault file, or settings replaces it, with a back button. The browser and Android back buttons do the same.
- Notes and todos show a `+` button above the bottom bar. In notes it opens the quick note.
- The bottom bar hides while the keyboard is open, so the editor keeps the room.

### Desktop, from 1024 px

- Panes sit side by side above a tmux status line. Notes: sections, list, and editor. Vault: tree and document.
- Status line: `lively`, the numbered views, then the connection state, unsent items, a running focus timer, and the clock. The `:` prompt opens in its place, with suggestions above it.
- Between 768 and 1023 px the layout is list and detail, with sections in a strip above the list.

### Two monitors as one wallpaper, exactly 3840x1080

- The app behaves as on the left monitor: 1920 px wide and 48 px short, so the Windows taskbar does not cover the status line. Dialogs, the command line, toasts, and login stay there too.
- The background effects cover both monitors.
- Windows may count the monitors the other way round, so a button at the right end of the status line moves the app to the other one. The choice stays on the device. Menus placed by script are moved back by the same 1920 px, and the app is shifted with `translate`, not a margin, because an open dialog turns the margin of `body` into padding.
- Only this size changes; the button shows nowhere else. The rules are at the end of `layout/shell.css`.
- Wallpaper Engine passes neither typing nor the mouse wheel to a web wallpaper. That is solved outside the app, by a small Windows helper in `wallpaper-input/` beside the repository.

### Addresses

| Path                                              | View                     | Key |
| ------------------------------------------------- | ------------------------ | --- |
| `/`                                               | login                    |     |
| `/notes`, `/notes/:id`, `?s=<section id>`, `?new` | notes                    | `1` |
| `/todos`                                          | todos                    | `2` |
| `/calendar`                                       | calendar                 | `3` |
| `/jobs`                                           | jobs                     | `4` |
| `/vault`, `/vault/<file path>`                    | vault                    | `5` |
| `/pictures`                                       | pictures                 | `6` |
| `/focus`                                          | Pomodoro and time blocks | `7` |
| `/settings`                                       | settings                 | `8` |

`/home` goes to `/notes`, and `/denied` goes to `/`. Other paths show "not found". Every view, open note, open vault file, and selected section is in the address, so back, forward, and reload work.

## Behavior

### Login

- Greeting, clock, and six digits that submit on the last one. A wrong code says so and clears. HTTP 429 shows how long to wait, from `Retry-After`. No answer says the server cannot be reached.
- A device that has signed in before opens straight into the app, also offline. The address asked for opens after login.

### Notes

- The list shows title, a one-line preview, and the state of unsent notes. Section names with counts select a section. `sectionOf` decides where a note is listed, and counts come from the notes list.
- Sections: add, rename, move up or down, and delete with a confirmation that says its notes move to the default section. On phones these are in a sheet opened from the section strip.
- The editor saves by itself, and `Ctrl/Cmd+S` saves now. The state is always visible: saved, unsaved, saving, offline, failed with a retry, or conflict. A conflict shows a bar with "keep mine" and "load theirs" and never covers the text.
- Rich editor with the existing toolbar, or a Markdown source mode. The owner can switch. A note for which `needsSourceEditor` is true opens as source and says why.
- A new version from another device replaces the text when nothing is unsaved.
- Reorder by dragging a handle, by touch, mouse, or keyboard. Move to a section by dropping on it or from the note menu. Delete asks once, in place.
- An unsent note is read-only and labelled as waiting. A failed one offers "send again" and "discard".
- Search filters as you type across all sections and shows the match, its section, and the count.

### Quick note

- One dialog replaces the header composer and the quick capture. Body, optional title, and section. An empty title becomes the date and time, as today.
- `Alt+N` or `Meta+N` toggles it and `Ctrl/Cmd+Enter` saves. The draft survives closing, and the body stays under the existing `quick-capture-draft` key.
- On desktop it opens once when the app opens. It does not close on blur or reopen on focus. On phones only `+` opens it.

### Todos

- Add at the top, Enter keeps the field ready for the next one. Tapping a row toggles it. A visible button edits it, never a double-click. Open ones first, then done ones.
- Deleting shows a toast with undo. Unsent and failed ones are marked.

### Vault

- Read-only. A folder tree with a path filter, then the document. Front matter is a quiet block above the text.
- `[[wikilinks]]`, with or without a label, heading, or folder, and relative `.md` links open the file in the vault when it exists. Otherwise they are plain text.
- Opened files stay readable offline.

### Command line

- `:` or `Ctrl/Cmd+K` opens it, and a button does on every size. Suggestions update while typing, arrows and Tab choose, Enter runs, Escape closes. An unknown command says so and stays open.
- `:go <view>` or just the view name, `:note [text]`, `:todo <text>`, `:section <name>`, `:open <note title>`, `:find <text>`, `:vault <path>`, `:theme dark|light`, `:sync`, `:logout`, `:help`.
- `1`-`9` change the view, `/` focuses the search of the view, `j` and `k` or arrows move in lists, Enter opens, Escape goes back, `?` lists the keys. Single keys do nothing while text is being edited.

### Settings

- Theme, background effects (matrix rain, photo, snow, fireworks, all off by default), matrix options, photo upload, Pomodoro sound, notifications with a test, install, log out, and the version of the app.
- Notification permission is requested only from the button, and the result shown is the real one.

### Motion

- 100 to 220 ms, `transform` and `opacity` only. Views and panes fade and move a few pixels, sheets slide, rows enter, leave, and reorder smoothly, and a row changed by another device is highlighted briefly.
- `prefers-reduced-motion` removes movement and the background effects. Hidden effects do not run.

## Component boundaries and data flow

The data layer is finished and tested. The interface uses it and does not repeat it.

| Module                                            | Use                                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `lib/session.ts`                                  | `useSession()`, `startSession()` after login, `endSession()` after logout                |
| `lib/realtime.ts`                                 | `useRealtime(enabled)` once in the shell, `useConnection()` for the status               |
| `lib/noteDrafts.ts`                               | `useNoteDraft(note)` for every note editor, `useDeleteNote()`                            |
| `api/notes.ts`                                    | `useNotes`, `useCreateNote`, `useMoveNote`, `useReorderNotes`, `matchNotes`, `sectionOf` |
| `api/sections.ts`, `api/todos.ts`, `api/vault.ts` | hooks for each list and its changes                                                      |
| `lib/offlineQueue.ts`                             | `resumeCreates()` for "send again", `discardCreate(id)`                                  |
| `lib/preferences.ts`                              | theme and effects                                                                        |
| `lib/pwa.ts`                                      | `useUpdateReady()`, `useInstall()`, `useNotificationLinks()`                             |
| `lib/pushNotifications.ts`                        | reminders on this device                                                                 |
| `lib/markdownEditorExtensions.ts`                 | `editorMarkdown(editor)` to read the editor, `needsSourceEditor(text)`                   |

The browser only calls its own origin. `/api` and `/ws` reach the backend through Vite locally and through Vercel and API Gateway in production. A server event names a domain, and the matching queries are fetched again.

New notes and todos wait in the persisted mutation cache and are sent in order. They carry an id made on the device, so a repeated request stores one copy. Edits to notes stay on the device until the server has them, and are checked against the note's revision. Other changes need a connection and say so when they fail.

The service worker stores the app shell and never touches `/api` or `/ws`. A new version is used after a reload, and the status line offers it.

## Accessibility and responsive behavior

- Works from 320 px, at 200 percent zoom, and in both orientations. Touch targets are at least 44 px. `100dvh` and safe-area insets keep bars clear of the system interface.
- Nothing depends on hover, double-click, or drag alone.
- Focus is always visible and returns to where it was when a sheet or dialog closes. Connection and save states are announced politely.
- Text passes AA in both themes, and no state is shown by color alone.

## Error handling

- A failed request keeps the last data on screen and says that it is not current. A view without any data shows the error and a retry.
- A write that fails restores the previous state and shows a toast with the reason from the server.
- One broken view shows its error in its own pane. The shell keeps working.

## Known limits

- The offline queue is stored per browser, not per tab. If two tabs are open offline, the one closed last decides what is kept.
- Editing in the rich editor normalizes Markdown, for example `*` bullets become `-`. Opening a note does not change it.

## Verification

Type check, lint, unit tests, and build pass. In a browser at 360, 390, 768, 1280, and 1920 px: every view opens, back and reload work, a note edited in one window appears in another within a second, a conflict keeps both texts, notes and todos written offline arrive once after reconnecting, and closing an editor right after typing saves. On the phone: install, open offline, keyboard, back button, and a test notification.
