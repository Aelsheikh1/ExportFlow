
import { Ship } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppLogo({ isCollapsed }: { isCollapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Ship className="h-6 w-6 text-primary" />
      <h1 className={cn(
        "text-xl font-bold font-headline text-foreground tracking-tight transition-opacity duration-300",
        isCollapsed ? "opacity-0 w-0" : "opacity-100"
      )}>
        ExportFlow
      </h1>
    </div>
  );
}
