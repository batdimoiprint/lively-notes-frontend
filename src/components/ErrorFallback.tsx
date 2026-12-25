import { type FallbackProps } from "react-error-boundary";
import { Button } from "./ui/button";
import { errorMessage } from "@/lib/httpErrors";

export default function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <div className="empty m-auto flex-col [overflow-wrap:anywhere]" role="alert">
      <span className="text-destructive">couldn’t open this view</span>
      {errorMessage(error)}
      <Button variant="outline" onClick={resetErrorBoundary}>
        retry
      </Button>
    </div>
  );
}
