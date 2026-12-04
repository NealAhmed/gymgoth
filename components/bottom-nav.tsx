"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Dumbbell, Home, MessageCircle, Scale, Utensils } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/today", label: "Today", icon: Home },
  { href: "/log/meal", label: "Meal", icon: Utensils },
  { href: "/log/workout", label: "Workout", icon: Dumbbell },
  { href: "/log/weight", label: "Weight", icon: Scale },
  { href: "/coach", label: "Chat", icon: MessageCircle },
  { href: "/history", label: "History", icon: CalendarDays },
];

export function BottomNav() {
  return <BottomNavView path={usePathname()} />;
}

/** Hook-free version, also used as the Suspense fallback while the URL is resolved. */
export function BottomNavView({ path }: { path: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-lg justify-around">
        {items.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href) || (href === "/today" && path.startsWith("/day"));
          return (
            <li key={href}>
              <Link href={href} className={cn("flex flex-col items-center gap-0.5 px-2 py-2 text-xs",
                active ? "text-violet-400 font-medium" : "text-muted-foreground")}>
                <Icon className="size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
