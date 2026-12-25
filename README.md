# Lively Notes Frontend

React Version for my local Lively Notes Desktop
Because why not have your own custom wallpaper?
This is a really cool pet project that uses AI as a strict teacher that guides me to learn all of react, typescript, and other libaries

Old Repo
https://github.com/batdimoiprint/Lively-Desktop-Notes

## Run It

```bash
pnpm install
pnpm dev             # http://localhost:5173, expects the backend on port 3000
pnpm test            # unit tests
pnpm lint
pnpm build           # one HTML file with the whole app, plus the service worker
pnpm preview         # serves that build, which is what works offline and installs
```

`LIVELY_BACKEND` names another backend. With the invented sample data of the backend (login code `123456`):

```bash
LIVELY_BACKEND=http://localhost:3100 pnpm dev --port 5180
```

There are no environment variables to set for a build. The browser only talks to its own address: Vite forwards `/api` and `/ws` locally, and `vercel.json` forwards `/api` in production.

Phones only install an app or allow notifications over HTTPS. `tailscale serve --bg --https=8443 http://localhost:5173` gives the preview such an address inside your own tailnet.

## What It Does

- Looks like a calm terminal: panes, a status line, and a `:` command line. Phones get a bottom bar instead.
- Notes in sections, todos, calendar with reminders, job tracker, memory vault, pictures, EDEN notebook, and a focus timer. Each view has its own address.
- Shows changes from other devices as they happen, over a WebSocket.
- Opens offline. New notes and todos wait on the device and are sent later. Typed text is kept until the server has it.

| Key                 | Does                                                |
| ------------------- | --------------------------------------------------- |
| `1` to `9`          | open a view                                         |
| `:` or `Ctrl/Cmd+K` | command line, for example `todo buy milk` or `sync` |
| `Alt+N`             | quick note                                          |
| `/`                 | search the view                                     |
| `j`, `k`, `Enter`   | move through a list and open                        |
| `Escape`            | go back                                             |
| `?`                 | all keys and commands                               |

## Where Things Are

- `src/layout`: the shell with its bars, and `shell.css` with the classes that all panes share
- `src/pages`: one file for each view, `src/routes` connects them to addresses
- `src/components`: parts of views, `ui/` holds the shadcn components
- `src/api`: requests and React Query hooks, one file for each backend domain
- `src/lib`: everything without a face, such as `realtime.ts`, `offlineQueue.ts`, `noteDrafts.ts`, and `commands.ts`
- `docs/superpowers/specs`: why it is built this way

## Libraries Used

- React
- TypeScript
- Vite, Vitest, and Vite PWA
- Tailwind CSS
- ShadCN UI (Radix UI components)
- React Router DOM
- TanStack React Query
- Axios
- Zustand
- Tiptap (Markdown editor) and React Markdown
- dnd kit
- Fireworks JS
- React Snowfall
- Sonner
- IDB Keyval (IndexedDB)
- Input OTP
- Lucide icons

## React Hooks

- useState - Used
- useEffect - Used
- useContext - Used
- useReducer
- useRef - Used
- useMemo - Used
- useCallback - Used
- useLayoutEffect - Used
- useId - Used
