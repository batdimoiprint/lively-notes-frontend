import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import JobTracker from "@/components/home/JobTracker/JobTracker";
import TodoList from "@/components/home/Todo/TodoList";
import { Toaster } from "@/components/ui/sonner";
import ProtectedLayout from "@/layout/ProtectedLayout";
import { views, type View } from "@/lib/interface";
import Calendar from "@/pages/Calendar";
import Focus from "@/pages/Focus";
import Landing from "@/pages/Landing";
import NotFound from "@/pages/NotFound";
import Notes from "@/pages/Notes";
import Pictures from "@/pages/Pictures";
import Settings from "@/pages/Settings";
import Vault from "@/pages/Vault";

const PAGES: Record<View, ReactNode> = {
  notes: <Notes />,
  todos: <TodoList />,
  calendar: <Calendar />,
  jobs: <JobTracker />,
  vault: <Vault />,
  pictures: <Pictures />,
  focus: <Focus />,
  settings: <Settings />,
};

/** What may follow the name of a view in the address. */
const DETAILS: Partial<Record<View, string>> = {
  notes: "/:id?",
  vault: "/*",
};

export default function AppRoute() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="home" element={<Navigate replace to="/notes" />} />
        <Route path="denied" element={<Navigate replace to="/" />} />
        <Route element={<ProtectedLayout />}>
          {views.map((view) => (
            <Route key={view} path={view + (DETAILS[view] ?? "")} element={PAGES[view]} />
          ))}
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster />
    </>
  );
}
