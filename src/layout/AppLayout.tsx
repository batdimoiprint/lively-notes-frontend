import { useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { ErrorBoundary } from "react-error-boundary";
import { useRealtime } from "@/lib/realtime";
import { useNotificationLinks } from "@/lib/pwa";
import { notesPath } from "@/lib/interface";
import { useCommands } from "@/hooks/useCommands";
import { useKeys } from "@/hooks/useKeys";
import { useViewport } from "@/hooks/useViewport";
import CommandLine from "@/components/CommandLine";
import Effects from "@/components/Effects";
import Help from "@/components/Help";
import QuickNote from "@/components/QuickNote";
import { Navigation, StatusLine, TopLine } from "./Bars";
import ErrorFallback from "@/components/ErrorFallback";

export default function AppLayout({ session }: { session: "in" }) {
  useRealtime(session === "in");
  useNotificationLinks();
  const { pathname, search } = useLocation();
  const view = pathname.split("/")[1];
  const keyboard = useViewport();
  const last = useRef("default");
  const section =
    view === "notes" ? new URLSearchParams(search).get("s") || "default" : last.current;
  last.current = section;
  const notesUrl = notesPath(section);
  const [command, setCommand] = useState(false);
  const [help, setHelp] = useState(false);
  const prompt = () => setCommand(true);
  const showHelp = () => setHelp(true);
  const run = useCommands(section, showHelp);
  useKeys({ notesUrl, onCommand: prompt, onHelp: showHelp });
  return (
    <div className="app" data-keyboard={keyboard}>
      <Effects />
      <TopLine onCommand={prompt} section={section} />
      <main className="workspace" key={view}>
        <ErrorBoundary FallbackComponent={ErrorFallback} resetKeys={[pathname]}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Navigation keyboard={keyboard} notesUrl={notesUrl} />
      <StatusLine onCommand={prompt} notesUrl={notesUrl} />
      <CommandLine open={command} onOpenChange={setCommand} onRun={run} />
      <Help open={help} onOpenChange={setHelp} />
      <QuickNote section={section} />
    </div>
  );
}
