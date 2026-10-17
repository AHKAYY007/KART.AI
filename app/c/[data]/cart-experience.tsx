"use client";

import { Brand } from "@/app/brand";
import { createCheckout, generateCart, runAgent, type AgentEvent } from "@/lib/api";
import { CATALOG } from "@/lib/catalog";
import { encodeCart, type Cart, type CartItem } from "@/lib/cart";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

type ItemProgress = {
  cleared: boolean;
  status?: "pending" | "failed" | "done";
  orderId?: string;
};

type FeedEntry = {
  id: string;
  itemName: string;
  label: string;
  tone: "neutral" | "amber" | "red" | "green";
  code?: string;
  output?: string;
};

const shopNames = {
  shopa: "Market",
  shopb: "Bottle shop",
  shopc: "Little comforts",
} as const;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const wait = (milliseconds: number) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

function storageKey(cartData: string) {
  return `kart:cleared:${cartData}`;
}

function ownerKey(cartData: string) {
  return `kart:owner:${cartData}`;
}

function readProgress(cartData: string, cart: Cart): Record<string, ItemProgress> {
  try {
    const saved: unknown = JSON.parse(
      window.localStorage.getItem(storageKey(cartData)) ?? "{}",
    );
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    const stored = saved as Record<string, unknown>;
    const recovered: Record<string, ItemProgress> = {};
    for (const item of cart.items) {
      const entry = stored[item.id];
      if (
        !entry ||
        typeof entry !== "object" ||
        !("cleared" in entry) ||
        entry.cleared !== true
      ) {
        continue;
      }
      const status =
        "status" in entry &&
        (entry.status === "pending" ||
          entry.status === "failed" ||
          entry.status === "done")
          ? entry.status === "pending"
            ? "failed"
            : entry.status
          : undefined;
      recovered[item.id] = {
        cleared: true,
        ...(status ? { status } : {}),
        ...("orderId" in entry && typeof entry.orderId === "string"
          ? { orderId: entry.orderId }
          : {}),
      };
    }
    return recovered;
  } catch {
    return {};
  }
}

function saveProgress(cartData: string, progress: Record<string, ItemProgress>) {
  try {
    window.localStorage.setItem(storageKey(cartData), JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

function ItemCard({
  item,
  progress,
  busy,
  error,
  onClear,
  onRetry,
  onRetryOrder,
  owner,
  onSave,
}: {
  item: CartItem;
  progress: ItemProgress | undefined;
  busy: boolean;
  error: string | undefined;
  onClear: (item: CartItem) => void;
  onRetry: (item: CartItem) => void;
  onRetryOrder: (item: CartItem) => void;
  owner: boolean;
  onSave: (item: CartItem) => void;
}) {
  const cleared = progress?.cleared;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [usd, setUsd] = useState(String(item.usd));
  const [qty, setQty] = useState(String(item.qty));
  const [editError, setEditError] = useState("");

  function beginEdit() {
    setName(item.name);
    setUsd(String(item.usd));
    setQty(String(item.qty));
    setEditError("");
    setEditing(true);
  }

  function saveEdits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(usd);
    const quantity = Number(qty);
    if (!name.trim() || !Number.isFinite(price) || price < 0) {
      setEditError("Add an item name and a valid price.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      setEditError("Quantity must be at least one.");
      return;
    }
    onSave({ ...item, name: name.trim(), usd: price, qty: quantity });
    setEditError("");
    setEditing(false);
  }

  useEffect(() => {
    if (!editing) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setEditing(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [editing]);

  return (
    <article className="item-card relative flex flex-col gap-4 rounded-2xl border p-4 shadow-[0_6px_20px_-16px_rgba(0,0,0,0.7)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_25px_-18px_rgba(0,0,0,0.8)] sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="item-emoji flex h-12 w-12 shrink-0 items-center justify-center rounded-[1rem] text-[1.55rem]" aria-hidden="true">
            {itemEmoji(item.sku)}
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-semibold tracking-[-0.02em]">
              {item.name}
            </h2>
            <div className="item-meta mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="item-shop rounded-full border px-2.5 py-1 font-medium">
                {shopNames[item.shop]}
              </span>
              <span>Qty {item.qty}</span>
            </div>
          </div>
        </div>

        <div className="item-actions flex items-center justify-between gap-4 border-t pt-3 sm:shrink-0 sm:justify-end sm:border-0 sm:pt-0">
          <span className="font-semibold tabular-nums">
            {money.format(item.usd * item.qty)}
          </span>
          {owner && !cleared && !editing && (
            <button
              className="owner-edit min-h-10 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5]"
              onClick={beginEdit}
              type="button"
            >
              Edit item
            </button>
          )}
          {cleared ? (
            <div className="flex min-h-10 items-center gap-2">
              <span className="cleared-badge cleared-stamp inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold">
                <span aria-hidden="true">✓</span> Cleared
              </span>
              {progress.orderId && (
                <span className="order-id max-w-28 truncate text-[11px]" title={`Order ${progress.orderId}`}>
                  #{progress.orderId}
                </span>
              )}
              {progress.status === "pending" && (
                <span className="order-id text-[11px]">ordering…</span>
              )}
              {progress.status === "failed" && (
                <button
                  className="failed-action min-h-9 rounded-full border px-3 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff9d8a]"
                  onClick={() => onRetryOrder(item)}
                  type="button"
                >
                  Retry order
                </button>
              )}
            </div>
          ) : error ? (
            <button
              className="failed-action min-h-10 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff9d8a]"
              onClick={() => onRetry(item)}
              type="button"
            >
              Try again
            </button>
          ) : (
            <button
              className="clear-item min-h-10 rounded-full px-4 text-xs font-semibold transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5] focus-visible:ring-offset-2 disabled:opacity-60"
              disabled={busy}
              onClick={() => onClear(item)}
              type="button"
            >
              {busy ? "Opening checkout…" : "Clear this item"}
            </button>
          )}
        </div>
      </div>
      {editing && (
        <div className="item-editor-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            aria-label="Close item editor"
            className="absolute inset-0 h-full w-full cursor-default"
            onClick={() => setEditing(false)}
            type="button"
          />
          <section
            aria-labelledby={`edit-title-${item.id}`}
            aria-modal="true"
            className="item-editor-dialog relative z-10"
            role="dialog"
          >
            <p className="cart-kicker text-[10px] font-semibold uppercase tracking-[0.16em]">
              Make it yours
            </p>
            <h2 className="item-editor-title headline mt-2 text-2xl" id={`edit-title-${item.id}`}>
              Tweak this item
            </h2>
            <form className="item-editor-form mt-5 grid gap-4" onSubmit={saveEdits}>
              <div className="sm:col-span-2">
                <label className="editor-label" htmlFor={`name-${item.id}`}>Item name</label>
                <input
                  autoFocus
                  className="editor-input"
                  id={`name-${item.id}`}
                  onChange={(event) => setName(event.target.value)}
                  value={name}
                />
              </div>
              <div>
                <label className="editor-label" htmlFor={`price-${item.id}`}>Price ($)</label>
                <input
                  className="editor-input"
                  id={`price-${item.id}`}
                  min="0"
                  onChange={(event) => setUsd(event.target.value)}
                  step="0.01"
                  type="number"
                  value={usd}
                />
              </div>
              <div>
                <label className="editor-label" htmlFor={`qty-${item.id}`}>Quantity</label>
                <input
                  className="editor-input"
                  id={`qty-${item.id}`}
                  min="1"
                  onChange={(event) => setQty(event.target.value)}
                  step="1"
                  type="number"
                  value={qty}
                />
              </div>
              {editError && <p className="edit-error text-xs sm:col-span-2" role="alert">{editError}</p>}
              <div className="flex flex-col-reverse gap-2 pt-1 sm:col-span-2 sm:flex-row sm:justify-end">
                <button
                  className="cancel-edit min-h-11 rounded-full border px-5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5]"
                  onClick={() => {
                    setEditing(false);
                    setEditError("");
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="save-edit min-h-11 rounded-full px-5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5]"
                  type="submit"
                >
                  Save changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </article>
  );
}

function itemEmoji(sku: string) {
  if (sku.startsWith("cake")) return "🎂";
  if (sku.startsWith("wine")) return "🍷";
  if (sku.startsWith("cand")) return "🕯️";
  if (sku.startsWith("rice")) return "🍚";
  return "🎁";
}

function TypedCode({ code }: { code: string }) {
  const [visibleCode, setVisibleCode] = useState("");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = window.setTimeout(() => setVisibleCode(code), 0);
      return () => window.clearTimeout(timer);
    }
    let position = 0;
    const timer = window.setInterval(() => {
      position = Math.min(position + 14, code.length);
      setVisibleCode(code.slice(0, position));
      if (position >= code.length) window.clearInterval(timer);
    }, 12);
    return () => window.clearInterval(timer);
  }, [code]);

  return (
    <pre className="terminal-code mt-3 max-h-52 overflow-auto rounded-xl bg-black/25 p-3 text-[11px] leading-[1.65]">
      <code>{visibleCode}</code>
    </pre>
  );
}

function ActivityFeed({
  entries,
  isWorking,
  error,
  onRetry,
  className = "",
}: {
  entries: FeedEntry[];
  isWorking: boolean;
  error: { item: CartItem; message: string } | null;
  onRetry: (() => void) | null;
  className?: string;
}) {
  return (
    <section
      className={`terminal flex max-h-[min(76vh,760px)] flex-col overflow-hidden rounded-[1.5rem] shadow-[0_18px_55px_-26px_rgba(17,24,21,0.55)] ${className}`}
      aria-label="Agent activity"
    >
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-white">Behind the cart</h2>
          <p className="mt-1 text-[11px] text-[#a3aaa6]">Agent activity · live</p>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-[#f0806c]" />
          <span className="h-2 w-2 rounded-full bg-[#f5c26b]" />
          <span className="h-2 w-2 rounded-full bg-[#7ce3b5]" />
        </div>
      </header>

      <div className="feed-scroll min-h-44 flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {!entries.length && !isWorking && (
          <div className="flex h-full min-h-36 flex-col items-center justify-center text-center">
            <span className="mb-3 text-2xl" aria-hidden="true">✳</span>
            <p className="text-sm text-[#e9ece8]">The agent&apos;s ready when you are.</p>
            <p className="mt-1 max-w-52 text-xs leading-5 text-[#a3aaa6]">
              Clear an item and watch it figure out the order.
            </p>
          </div>
        )}
        {entries.map((entry) => (
          <article className="border-l border-white/10 pl-3" key={entry.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p
                className={`text-xs font-semibold ${
                  entry.tone === "red"
                    ? "terminal-error"
                    : entry.tone === "green"
                      ? "terminal-code"
                      : entry.tone === "amber"
                        ? "terminal-amber"
                        : "text-[#e9ece8]"
                }`}
              >
                {entry.label}
              </p>
              <span className="text-[10px] text-[#777f7b]">{entry.itemName}</span>
            </div>
            {entry.code && <TypedCode code={entry.code} />}
            {entry.output && (
              <pre
                className={`mt-2 whitespace-pre-wrap break-words text-[11px] leading-5 ${
                  entry.tone === "red" ? "terminal-error" : "terminal-muted"
                }`}
              >
                {entry.output}
              </pre>
            )}
          </article>
        ))}
        {isWorking && (
          <p className="flex items-center gap-2 pt-1 text-xs text-[#a3aaa6]" role="status">
            <span className="working-dot h-2 w-2 rounded-full bg-[#7ce3b5]" />
            Agent is working in a sandbox…
          </p>
        )}
        {error && (
          <div className="rounded-xl border border-[#ff9d8a]/20 bg-[#ff9d8a]/[0.07] p-3">
            <p className="text-xs font-semibold text-[#ff9d8a]">
              Couldn&apos;t finish ordering {error.item.name}.
            </p>
            <p className="mt-1 text-[11px] leading-5 text-[#d1aaa1]">{error.message}</p>
            {onRetry && (
              <button
                className="mt-3 min-h-9 rounded-full border border-[#ff9d8a]/40 px-3 text-xs font-semibold text-[#ffb4a4] transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff9d8a]"
                onClick={onRetry}
                type="button"
              >
                Retry order
              </button>
            )}
          </div>
        )}
      </div>
      <footer className="flex items-center gap-2 border-t border-white/10 px-5 py-3 text-[10px] text-[#7f8984]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#7ce3b5]" />
        Sandbox session · secure checkout
      </footer>
    </section>
  );
}

export default function CartExperience({
  cart,
  cartData,
  ownerHint,
}: {
  cart: Cart;
  cartData: string;
  ownerHint: boolean;
}) {
  const router = useRouter();
  const [currentCart, setCurrentCart] = useState(cart);
  const [currentData, setCurrentData] = useState(cartData);
  const currentDataRef = useRef(cartData);
  const [isOwner, setIsOwner] = useState(ownerHint);
  const [progress, setProgress] = useState<Record<string, ItemProgress>>({});
  const progressRef = useRef<Record<string, ItemProgress>>({});
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [checkoutErrors, setCheckoutErrors] = useState<Record<string, string>>({});
  const [entries, setEntries] = useState<FeedEntry[]>([]);
  const [workingItem, setWorkingItem] = useState<string | null>(null);
  const [agentError, setAgentError] = useState<{
    item: CartItem;
    message: string;
  } | null>(null);
  const [refinementPrompt, setRefinementPrompt] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [refinementError, setRefinementError] = useState("");
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItemSku, setNewItemSku] = useState<string>(CATALOG[0].sku);
  const [newItemQty, setNewItemQty] = useState("1");
  const [addItemError, setAddItemError] = useState("");
  const [feedOpen, setFeedOpen] = useState(false);
  const [toast, setToast] = useState("");
  const handledPaid = useRef(false);
  const entrySequence = useRef(0);

  const pushEntry = useCallback(
    (entry: Omit<FeedEntry, "id">) => {
      entrySequence.current += 1;
      setEntries((current) => [
        ...current,
        { ...entry, id: `${Date.now()}-${entrySequence.current}` },
      ]);
    },
    [],
  );

  const updateProgress = useCallback(
    (itemId: string, update: ItemProgress) => {
      const next = { ...progressRef.current, [itemId]: update };
      progressRef.current = next;
      setProgress(next);
      if (!saveProgress(currentDataRef.current, next)) {
        setToast("Updates will last only while this cart stays open.");
      }
    },
    [],
  );

  const playAgent = useCallback(
    async (item: CartItem) => {
      if (workingItem) return;
      setAgentError(null);
      setWorkingItem(item.id);
      updateProgress(item.id, { cleared: true, status: "pending" });
      pushEntry({
        itemName: item.name,
        label: "Payment confirmed · agent starting",
        tone: "amber",
      });

      try {
        const result = await runAgent(item.shop, item.sku);
        for (const event of result.events) {
          await wait(350);
          playEvent(event, item, pushEntry);
        }
        const order = result.order ?? latestOrder(result.events);
        if (!result.ok) {
          throw new Error("The shop couldn't confirm this order after a few tries.");
        }
        updateProgress(item.id, {
          cleared: true,
          status: "done",
          ...(order?.order_id ? { orderId: order.order_id } : {}),
        });
      } catch (reason) {
        const message =
          reason instanceof Error
            ? reason.message
            : "Something went wrong while placing the order.";
        updateProgress(item.id, { cleared: true, status: "failed" });
        setAgentError({ item, message });
      } finally {
        setWorkingItem(null);
      }
    },
    [pushEntry, updateProgress, workingItem],
  );

  useEffect(() => {
    const saved = readProgress(cartData, cart);
    progressRef.current = saved;
    setProgress(saved);
  }, [cart, cartData]);

  useEffect(() => {
    try {
      setIsOwner(window.sessionStorage.getItem(ownerKey(cartData)) === "1");
    } catch {
      setIsOwner(false);
    }
  }, [cartData]);

  useEffect(() => {
    if (handledPaid.current) return;
    const url = new URL(window.location.href);
    const paidId = url.searchParams.get("paid");
    if (!paidId) return;

    handledPaid.current = true;
    url.searchParams.delete("paid");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );

    const item = currentCart.items.find((candidate) => candidate.id === paidId);
    if (!item || progressRef.current[paidId]?.status === "done") return;
    if (!progressRef.current[paidId]?.cleared) {
      updateProgress(paidId, { cleared: true, status: "pending" });
    }
    void playAgent(item);
  }, [currentCart.items, playAgent, updateProgress]);

  const total = useMemo(
    () =>
      currentCart.items.reduce((sum, item) => sum + item.usd * item.qty, 0),
    [currentCart.items],
  );
  const clearedCount = currentCart.items.filter(
    (item) => progress[item.id]?.cleared,
  ).length;
  const progressPercent = currentCart.items.length
    ? (clearedCount / currentCart.items.length) * 100
    : 0;
  const retryAgent = agentError ? () => void playAgent(agentError.item) : null;
  const availableCatalogItems = CATALOG.filter(
    (product) =>
      !currentCart.items.some((item) => item.sku === product.sku),
  );

  function publishCart(updatedCart: Cart, message: string) {
    const updatedData = encodeCart(updatedCart);
    const url = new URL(window.location.href);
    const nextPath = `/c/${updatedData}${url.search}${url.hash}`;
    let persistenceWarning = false;

    if (currentData !== updatedData) {
      let ownerSessionSaved = true;
      try {
        window.sessionStorage.setItem(ownerKey(updatedData), "1");
      } catch {
        ownerSessionSaved = false;
      }
      try {
        window.sessionStorage.removeItem(ownerKey(currentData));
      } catch {
        // The new owner marker is enough to keep this cart editable.
      }
      if (!saveProgress(updatedData, progressRef.current)) {
        persistenceWarning = true;
      }
      persistenceWarning ||= !ownerSessionSaved;
      currentDataRef.current = updatedData;
      setCurrentData(updatedData);
      setIsOwner(true);
      router.replace(nextPath, { scroll: false });
    }
    setCurrentCart(updatedCart);
    setToast(
      persistenceWarning
        ? `${message} This browser couldn't save your changes.`
        : message,
    );
    window.setTimeout(() => setToast(""), 2400);
  }

  function saveItem(itemToSave: CartItem) {
    const updatedCart = {
      ...currentCart,
      items: currentCart.items.map((item) =>
        item.id === itemToSave.id ? itemToSave : item,
      ),
    };
    publishCart(updatedCart, "Item updated · share link refreshed");
  }

  async function refineCart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const instruction = refinementPrompt.trim();
    if (!instruction || isRefining) return;

    setIsRefining(true);
    setRefinementError("");
    try {
      const revised = await generateCart(
        `Update this shopping cart according to the requested change. Keep items that still fit, replace or remove items that do not, and return the full revised cart.\nCurrent cart: ${JSON.stringify(currentCart)}\nRequested change: ${instruction}`,
      );
      const clearedItems = currentCart.items.filter(
        (item) => progressRef.current[item.id]?.cleared,
      );
      const lockedSkus = new Set(clearedItems.map((item) => item.sku));
      const lockedIds = new Set(clearedItems.map((item) => item.id));
      const revisedItems = revised.items.filter(
        (item) => !lockedSkus.has(item.sku) && !lockedIds.has(item.id),
      );
      publishCart(
        { title: revised.title, items: [...clearedItems, ...revisedItems] },
        "Cart updated · share link refreshed",
      );
      setRefinementPrompt("");
    } catch (reason) {
      setRefinementError(
        reason instanceof Error
          ? reason.message
          : "We couldn't update that cart. Please try again.",
      );
    } finally {
      setIsRefining(false);
    }
  }

  function addCatalogItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedSku = availableCatalogItems.some(
      (entry) => entry.sku === newItemSku,
    )
      ? newItemSku
      : availableCatalogItems[0]?.sku;
    const product = CATALOG.find((entry) => entry.sku === selectedSku);
    const quantity = Number(newItemQty);
    if (!product || !availableCatalogItems.some((entry) => entry.sku === product.sku)) {
      setAddItemError("Choose an item that isn't already in this cart.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 6) {
      setAddItemError("Choose a quantity from 1 to 6.");
      return;
    }

    publishCart(
      {
        ...currentCart,
        items: [
          ...currentCart.items,
          {
            id: product.sku,
            sku: product.sku,
            name: product.name,
            usd: product.usd,
            qty: quantity,
            shop: product.shop,
          },
        ],
      },
      "Item added · share link refreshed",
    );
    setIsAddingItem(false);
    setNewItemQty("1");
    setAddItemError("");
  }

  async function clearItem(item: CartItem) {
    if (checkoutBusy) return;
    setCheckoutBusy(item.id);
    setCheckoutErrors((current) => ({ ...current, [item.id]: "" }));
    try {
      const url = await createCheckout(currentData, item.id);
      window.location.assign(url);
    } catch (reason) {
      setCheckoutErrors((current) => ({
        ...current,
        [item.id]:
          reason instanceof Error ? reason.message : "Checkout couldn't start.",
      }));
    } finally {
      setCheckoutBusy(null);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/c/${currentData}`,
      );
      setToast("Share link copied");
    } catch {
      setToast("Copy the link from your address bar");
    }
    window.setTimeout(() => setToast(""), 2400);
  }

  const desktopFeed = (
    <ActivityFeed
      entries={entries}
      error={agentError}
      isWorking={workingItem !== null}
      onRetry={retryAgent}
    />
  );

  return (
    <main className={`${isOwner ? "cart-owner-shell" : "cart-shell"} min-h-screen pb-24 lg:pb-12`}>
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Brand />
        <span className="cart-top-badge rounded-full border px-3 py-2 text-[11px] font-medium sm:text-xs">
          A cart made to share
        </span>
      </header>

      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-8 px-5 pb-10 pt-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10 lg:pt-9 xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="min-w-0">
          <div className="cart-heading flex flex-col gap-6 border-b pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="cart-kicker mb-3 text-[11px] font-semibold uppercase tracking-[0.16em]">
                A little something, together
              </p>
              <h1 className="headline max-w-2xl text-4xl leading-[1.06] tracking-[-0.04em] sm:text-5xl">
                {currentCart.title}
              </h1>
              <p className="cart-subtitle mt-3 text-sm">
                Pick a piece to make someone&apos;s day.
              </p>
            </div>
            <button
              className="cart-share inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5]"
              onClick={() => void copyLink()}
              type="button"
            >
              <span aria-hidden="true">↗</span> Copy share link
            </button>
          </div>

          {isOwner && (
            <form
              className="owner-composer my-5 p-4 sm:p-5"
              onSubmit={(event) => void refineCart(event)}
            >
              <label
                className="owner-composer-label mb-2 block text-sm font-semibold"
                htmlFor="cart-refinement"
              >
                Want to tweak the plan?
              </label>
              <p className="owner-composer-hint mb-3 text-xs leading-5">
                Tell KART what to change. Your friends&apos; cleared items stay put.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <textarea
                  className="owner-prompt min-h-12 flex-1 text-sm leading-5"
                  id="cart-refinement"
                  onChange={(event) => setRefinementPrompt(event.target.value)}
                  placeholder="Make the dinner more vegan…"
                  rows={2}
                  value={refinementPrompt}
                />
                <button
                  className="owner-update inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5] focus-visible:ring-offset-2 disabled:cursor-wait"
                  disabled={!refinementPrompt.trim() || isRefining}
                  type="submit"
                >
                  {isRefining ? (
                    <>
                      <span className="button-spinner" aria-hidden="true" />
                      Updating…
                    </>
                  ) : (
                    <>Update cart <span aria-hidden="true">↗</span></>
                  )}
                </button>
              </div>
              {refinementError && (
                <p className="owner-feedback mt-3 text-xs" role="alert">
                  {refinementError}
                </p>
              )}
            </form>
          )}

          <div className="py-6">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="cart-progress-copy font-semibold">
                {clearedCount} of {currentCart.items.length} cleared
              </span>
              <span className="cart-muted">{Math.round(progressPercent)}%</span>
            </div>
            <div
              className="cart-progress-track h-2 overflow-hidden rounded-full"
              role="progressbar"
              aria-label="Cart items cleared"
              aria-valuenow={clearedCount}
              aria-valuemin={0}
              aria-valuemax={currentCart.items.length}
            >
              <div
                className="h-full rounded-full bg-[#4f8a64] transition-[width] duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {isOwner && (
            <section className="add-item-panel mb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="add-item-summary text-sm font-semibold">Something missing?</h2>
                  <p className="cart-muted mt-1 text-xs">Add another shop item to the list.</p>
                </div>
                <button
                  className="add-item-toggle min-h-10 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5]"
                  disabled={availableCatalogItems.length === 0}
                  onClick={() => {
                    setAddItemError("");
                    setIsAddingItem((value) => !value);
                  }}
                  type="button"
                >
                  {availableCatalogItems.length === 0
                    ? "All shop items added"
                    : isAddingItem
                      ? "Close"
                      : "+ Add an item"}
                </button>
              </div>
              {isAddingItem && availableCatalogItems.length > 0 && (
                <form
                  className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px_auto] sm:items-end"
                  onSubmit={addCatalogItem}
                >
                  <div>
                    <label className="editor-label" htmlFor="new-item-sku">Choose an item</label>
                    <select
                      className="add-item-select"
                      id="new-item-sku"
                      onChange={(event) => setNewItemSku(event.target.value)}
                      value={
                        availableCatalogItems.some((item) => item.sku === newItemSku)
                          ? newItemSku
                          : availableCatalogItems[0].sku
                      }
                    >
                      {availableCatalogItems.map((product) => (
                        <option key={product.sku} value={product.sku}>
                          {product.name} · {shopNames[product.shop]} · {money.format(product.usd)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="editor-label" htmlFor="new-item-qty">Quantity</label>
                    <input
                      className="editor-input"
                      id="new-item-qty"
                      max="6"
                      min="1"
                      onChange={(event) => setNewItemQty(event.target.value)}
                      step="1"
                      type="number"
                      value={newItemQty}
                    />
                  </div>
                  <button
                    className="save-edit min-h-11 rounded-full px-5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5]"
                    type="submit"
                  >
                    Add to cart
                  </button>
                  {addItemError && <p className="edit-error text-xs sm:col-span-full" role="alert">{addItemError}</p>}
                </form>
              )}
            </section>
          )}

          <div className="space-y-3">
            {currentCart.items.map((item) => (
              <div key={item.id}>
                <ItemCard
                  item={item}
                  progress={progress[item.id]}
                  busy={checkoutBusy === item.id}
                  error={checkoutErrors[item.id] || undefined}
                  onClear={(selected) => void clearItem(selected)}
                  onRetry={(selected) => void clearItem(selected)}
                  onRetryOrder={(selected) => void playAgent(selected)}
                  owner={isOwner}
                  onSave={saveItem}
                />
                {checkoutErrors[item.id] && (
                  <p className="checkout-error px-2 pt-2 text-xs" role="alert">
                    {checkoutErrors[item.id]}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="cart-total mt-5 flex items-center justify-between rounded-2xl px-5 py-4">
            <div>
              <p className="cart-total-label text-xs font-medium">Cart total</p>
              <p className="cart-muted mt-0.5 text-[11px]">
                Every bit helps make it happen
              </p>
            </div>
            <p className="text-xl font-semibold tabular-nums tracking-tight">
              {money.format(total)}
            </p>
          </div>

          <p className="cart-note mt-6 text-center text-xs leading-5">
            Your friends can clear individual items. We&apos;ll take it from
            there.
          </p>
        </section>

        <aside className="hidden lg:block lg:pt-1">{desktopFeed}</aside>
      </div>

      <button
        aria-expanded={feedOpen}
        aria-label="Open agent activity"
        className="fixed bottom-4 left-1/2 z-30 inline-flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-[#14171a] px-5 text-sm font-semibold text-white shadow-xl transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce3b5] focus-visible:ring-offset-2 lg:hidden"
        onClick={() => setFeedOpen(true)}
        type="button"
      >
        <span className="h-2 w-2 rounded-full bg-[#7ce3b5]" />
        Agent activity
        {workingItem && <span className="working-dot terminal-amber">· live</span>}
      </button>

      {feedOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/35 p-3 backdrop-blur-[2px] lg:hidden">
          <button
            aria-label="Close agent activity"
            className="absolute inset-0 h-full w-full cursor-default"
            onClick={() => setFeedOpen(false)}
            type="button"
          />
          <div className="relative z-10 w-full">
            <div className="mb-2 flex justify-center">
              <button
                aria-label="Close activity panel"
                className="h-1.5 w-10 rounded-full bg-white/80"
                onClick={() => setFeedOpen(false)}
                type="button"
              />
            </div>
            <ActivityFeed
              className="max-h-[78svh]"
              entries={entries}
              error={agentError}
              isWorking={workingItem !== null}
              onRetry={retryAgent}
            />
          </div>
        </div>
      )}

      {toast && (
        <p
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1b1b18] px-4 py-2.5 text-xs font-medium text-white shadow-lg sm:bottom-7"
          role="status"
        >
          {toast}
        </p>
      )}
    </main>
  );
}

function playEvent(
  event: AgentEvent,
  item: CartItem,
  pushEntry: (entry: Omit<FeedEntry, "id">) => void,
) {
  if (event.type === "code") {
    pushEntry({
      itemName: item.name,
      label:
        event.attempt === 1
          ? "Writing adapter, attempt 1"
          : `Fixing the code, attempt ${event.attempt}`,
      tone: "amber",
      code: event.code,
    });
    return;
  }

  if (event.type === "run") {
    if (event.stderr.trim()) {
      pushEntry({
        itemName: item.name,
        label: "Shop said",
        tone: "red",
        output: event.stderr.trim(),
      });
    }
    if (event.stdout.trim()) {
      pushEntry({
        itemName: item.name,
        label: "Running in sandbox",
        tone: event.stderr.trim() ? "red" : "neutral",
        output: event.stdout.trim(),
      });
    } else if (!event.stderr.trim()) {
      pushEntry({
        itemName: item.name,
        label: "Running in sandbox",
        tone: "neutral",
      });
    }
    return;
  }

  pushEntry({
    itemName: item.name,
    label: `Order placed · ${event.order.order_id}`,
    tone: "green",
    output: event.order.item,
  });
}

function latestOrder(events: AgentEvent[]) {
  return [...events].reverse().find((event) => event.type === "success")?.order;
}
