import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { followTheme } from "@/lib/preferences";
import { registerServiceWorker } from "@/lib/pwa";
import { restoreStoredCache } from "@/lib/storedCache";

followTheme();
void registerServiceWorker();
// Storage that is slow or never answers must not keep the app from starting.
await Promise.race([restoreStoredCache(), new Promise((resolve) => setTimeout(resolve, 1000))]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
