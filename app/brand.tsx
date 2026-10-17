import Link from "next/link";

export function Brand() {
  return (
    <Link
      className="brand inline-flex items-center gap-2 text-[1.7rem] leading-none"
      href="/"
      aria-label="KART home"
    >
      KART <span className="brand-cart" aria-hidden="true">🛒</span>
    </Link>
  );
}
