"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/app/brand";
import { generateCart } from "@/lib/api";
import { encodeCart } from "@/lib/cart";

const examples = [
  "Dinner for 6 and a gift for mum under $50",
  "A cozy movie night for two",
  "Thank-you treats for my team",
];

export default function Home() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [isBuilding, setIsBuilding] = useState(false);
  const [error, setError] = useState("");

  async function buildCart() {
    if (!prompt.trim() || isBuilding) return;
    setIsBuilding(true);
    setError("");
    try {
      const cart = await generateCart(prompt.trim());
      const data = encodeCart(cart);
      try {
        window.sessionStorage.setItem(`kart:owner:${data}`, "1");
      } catch {
        // Keep cart generation available when the browser blocks session storage.
      }
      router.push(`/c/${data}?owner=1`);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Something went wrong. Give it another try.",
      );
    } finally {
      setIsBuilding(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-6 sm:px-8">
        <Brand />
        <span className="hidden text-sm font-medium text-[#6f716b] sm:block">
          Good things are better shared.
        </span>
      </header>

      <section className="hero-wrap relative mx-auto flex min-h-[calc(100svh-88px)] w-full max-w-7xl flex-col items-center px-5 pb-16 pt-10 text-center sm:px-8 sm:pt-14">
        <div className="hero-orbit" aria-hidden="true" />
        <div className="relative z-10 flex w-full max-w-3xl flex-col items-center">
          <div className="eyebrow mb-6 inline-flex items-center gap-2 rounded-full border border-[#e5ddce] bg-white/65 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#4e6755]">
            <span className="h-2 w-2 rounded-full bg-[#ff6b4a]" />
            Thoughtful shopping, together
          </div>
          <h1 className="headline max-w-3xl text-[3.15rem] leading-[0.99] tracking-[-0.045em] sm:text-7xl md:text-[5.5rem]">
            The best gifts
            <br />
            <span className="headline-accent">come together.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-[#64665f] sm:text-lg">
            Tell us what the occasion calls for. We&apos;ll make the list, your
            people can pick up the tab.
          </p>

          <form
            className="prompt-card mt-10 w-full rounded-[1.75rem] border border-[#e7dfd0] bg-[#fffdf8] p-3 text-left shadow-[0_20px_70px_-38px_rgba(48,42,28,0.32)] sm:p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void buildCart();
            }}
          >
            <label className="sr-only" htmlFor="occasion-prompt">
              Describe what you need
            </label>
            <textarea
              id="occasion-prompt"
              className="min-h-[118px] w-full resize-none bg-transparent px-3 py-3 text-base leading-7 text-[#1b1b18] outline-none placeholder:text-[#99968c] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1f4d3a]/50 sm:px-4"
              placeholder="Dinner for 6 and a gift for mum under $50..."
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              disabled={isBuilding}
            />
            <div className="flex flex-col gap-3 border-t border-[#eee8dc] px-2 pt-3 sm:flex-row sm:items-center sm:justify-between sm:px-3">
              <span className="hidden text-xs text-[#8b897f] sm:block">
                A little detail goes a long way
              </span>
              <button
                className="primary-button inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#173d2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-75 sm:ml-auto"
                type="submit"
                disabled={!prompt.trim() || isBuilding}
              >
                {isBuilding ? (
                  <>
                    <span className="button-spinner" aria-hidden="true" />
                    Picking the good stuff…
                  </>
                ) : (
                  <>
                    Build my cart <span aria-hidden="true">↗</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div
              className="mt-4 flex w-full items-center justify-between gap-4 rounded-xl border border-[#e9b4a5] bg-[#fff2ee] px-4 py-3 text-left text-sm text-[#963e2a]"
              role="alert"
            >
              <span>{error}</span>
              <button
                className="shrink-0 font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#963e2a]"
                onClick={() => void buildCart()}
                type="button"
              >
                Try again
              </button>
            </div>
          )}

          <div className="mt-8 flex flex-col items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#89877d]">
              Need a starting point?
            </span>
            <div className="flex flex-wrap justify-center gap-2">
              {examples.map((example) => (
                <button
                  className="example-chip rounded-full border border-[#e8e0d2] bg-white/65 px-4 py-2.5 text-xs text-[#5f615b] transition hover:-translate-y-0.5 hover:border-[#c8d4c7] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a]"
                  key={example}
                  onClick={() => setPrompt(example)}
                  type="button"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-16 flex items-center gap-3 text-xs font-medium text-[#89877d]">
            <span className="h-px w-8 bg-[#d9d0c1]" />
            Describe it, share it and your friends pay it.
            <span className="h-px w-8 bg-[#d9d0c1]" />
          </div>
        </div>
      </section>
    </main>
  );
}
