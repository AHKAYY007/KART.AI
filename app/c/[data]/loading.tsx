import { Brand } from "@/app/brand";

export default function CartLoading() {
  return (
    <main className="cart-shell min-h-screen px-5 sm:px-8">
      <header className="mx-auto w-full max-w-7xl py-6">
        <Brand />
      </header>
      <section className="mx-auto flex min-h-[70svh] max-w-7xl flex-col items-center justify-center text-center">
        <span className="text-4xl" aria-hidden="true">🛒</span>
        <p className="mt-5 text-sm text-[#6f716b]" role="status">
          Unpacking the good things…
        </p>
      </section>
    </main>
  );
}
