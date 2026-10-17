import { Brand } from "@/app/brand";
import Link from "next/link";
import CartExperience from "./cart-experience";
import { decodeCart } from "@/lib/cart";

export default async function CartPage({
  params,
  searchParams,
}: {
  params: Promise<{ data: string }>;
  searchParams: Promise<{ owner?: string }>;
}) {
  const [{ data }, { owner }] = await Promise.all([params, searchParams]);
  const cart = decodeCart(data);

  if (!cart) {
    return (
      <main className="cart-shell mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 sm:px-8">
        <header className="py-6">
          <Brand />
        </header>
        <section className="flex flex-1 flex-col items-center justify-center pb-24 text-center">
          <span className="text-5xl" aria-hidden="true">🛒</span>
          <h1 className="headline mt-6 text-4xl">This cart got away.</h1>
          <p className="cart-subtitle mt-3 max-w-sm text-sm leading-6">
            This share link doesn&apos;t look quite right. Ask the cart&apos;s
            creator to send it again.
          </p>
          <Link
            className="primary-button mt-7 inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#173d2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a] focus-visible:ring-offset-2"
            href="/"
          >
            Make a new cart
          </Link>
        </section>
      </main>
    );
  }

  return <CartExperience cart={cart} cartData={data} ownerHint={owner === "1"} />;
}
