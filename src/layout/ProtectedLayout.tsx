import { Navigate, useLocation } from "react-router-dom";
import { useSession } from "@/lib/session";
import AppLayout from "./AppLayout";

export default function ProtectedLayout() {
  const session = useSession();
  const { pathname, search, hash } = useLocation();
  if (session === "checking")
    return (
      <main role="status" className="empty h-dvh">
        checking session…
      </main>
    );
  if (session === "out")
    return <Navigate to="/" replace state={{ from: pathname + search + hash }} />;
  return <AppLayout session={session} />;
}
