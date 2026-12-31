import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

export function NotFoundPage({ what = "page" }: { what?: string }) {
  return (
    <EmptyState
      as="h1"
      icon={Compass}
      title={`We can't find that ${what}`}
      description="It may have been removed when the demo data was reset."
      action={
        <Button asChild>
          <Link to="/">Go to the dashboard</Link>
        </Button>
      }
    />
  );
}
