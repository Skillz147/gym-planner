import Link from "next/link";
import { cn } from "@/lib/utils";

const links = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

/** Small About · Privacy · Terms links for page footers. */
export function SiteFooterLinks({ className }: { className?: string }) {
  return (
    <nav
      aria-label="Site information"
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground",
        className,
      )}
    >
      {links.map((link, i) => (
        <span key={link.href} className="flex items-center gap-3">
          {i > 0 ? <span aria-hidden>·</span> : null}
          <Link href={link.href} className="hover:text-foreground hover:underline">
            {link.label}
          </Link>
        </span>
      ))}
    </nav>
  );
}
