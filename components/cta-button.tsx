import Link from "next/link";

interface CtaButtonProps {
  href: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary";
  className?: string;
  external?: boolean;
  gaOfferSlug?: string;
  gaCategory?: string;
  gaHasCashback?: boolean;
  gaLocation?: string;
  /** Aktivuje Tipli Guest Click-Out modál pro nepřihlášené návštěvníky (jen pokud gaHasCashback === true) */
  cashbackOfferName?: string;
  cashbackLabel?: string | null;
}

export function CtaButton({
  href,
  children,
  size = "md",
  variant = "primary",
  className = "",
  external,
  gaOfferSlug,
  gaCategory,
  gaHasCashback,
  gaLocation,
  cashbackOfferName,
  cashbackLabel,
}: CtaButtonProps) {
  const sizeClasses = {
    sm: "px-4 py-2 text-sm",
    md: "px-6 py-3 text-base",
    lg: "px-8 py-4 text-lg",
  };

  const variantClasses = {
    primary: "bg-green text-navy hover:bg-green-light hover:shadow-lg hover:shadow-green/20",
    secondary: "border border-slate-200 text-navy hover:bg-slate-50",
  };

  const isAffiliateOrExternal =
    external || href.startsWith("/go/") || href.startsWith("http://") || href.startsWith("https://");

  const classes = `inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all ${sizeClasses[size]} ${variantClasses[variant]} ${className}`;

  const icon = variant === "primary" && (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      aria-hidden="true"
      className="w-4 h-4 shrink-0"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
      />
    </svg>
  );

  const enableCashbackGate = Boolean(
    gaHasCashback && cashbackLabel && href.startsWith("/go/")
  );

  // Používáme nativní <a> pro /go/ a externí affiliate odkazy:
  // 1) Next.js <Link> by prefetchoval /go/ a zkresloval statistiku kliků
  // 2) rel="nofollow sponsored noopener" splňuje pravidla Google Search pro affiliate
  if (isAffiliateOrExternal) {
    return (
      <a
        href={href}
        target="_blank"
        rel="nofollow sponsored noopener"
        className={classes}
        data-ga-offer={gaOfferSlug}
        data-ga-category={gaCategory}
        data-ga-cashback={gaHasCashback !== undefined ? String(gaHasCashback) : undefined}
        data-ga-location={gaLocation}
        data-cashback-gate={enableCashbackGate ? "true" : undefined}
        data-offer-name={enableCashbackGate ? cashbackOfferName : undefined}
        data-cashback-label={enableCashbackGate ? cashbackLabel || undefined : undefined}
      >
        {children}
        {icon}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {children}
      {icon}
    </Link>
  );
}
