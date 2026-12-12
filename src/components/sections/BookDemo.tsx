import { routes, site } from "@/content/site";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";

/**
 * "Book a demo": a link to /book-a-demo, where the meetings scheduler sits on
 * the page (owner decision, 12 Dec 2026). Used in the header, every hero and
 * every closing band.
 */
export function BookDemo({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <Button href={routes.bookDemo} variant={variant} size={size} className={className}>
      {site.bookDemo.label}
    </Button>
  );
}
