import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
export default function NotFound() {
  return (
    <main className="grid h-dvh place-content-center gap-3 p-6">
      <h1 className="text-xl font-semibold">
        <span className="text-primary">404</span> · not found
      </h1>
      <Link className="action" to="/">
        <ArrowLeft size={16} />
        back to lively
      </Link>
    </main>
  );
}
