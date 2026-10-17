import { isCart, type Cart, type Shop } from "@/lib/cart";

export type AgentEvent =
  | { type: "code"; attempt: number; code: string }
  | { type: "run"; attempt: number; stdout: string; stderr: string }
  | {
      type: "success";
      attempt: number;
      order: { order_id: string; item: string };
    };

export type AgentResult = {
  ok: boolean;
  order?: { order_id: string; item: string };
  events: AgentEvent[];
};

function isAgentEvent(value: unknown): value is AgentEvent {
  if (!value || typeof value !== "object" || !("type" in value)) return false;
  if (
    !("attempt" in value) ||
    typeof value.attempt !== "number" ||
    !Number.isInteger(value.attempt) ||
    value.attempt < 1
  ) {
    return false;
  }
  if (value.type === "code") {
    return "code" in value && typeof value.code === "string";
  }
  if (value.type === "run") {
    return (
      "stdout" in value &&
      typeof value.stdout === "string" &&
      "stderr" in value &&
      typeof value.stderr === "string"
    );
  }
  return (
    value.type === "success" &&
    "order" in value &&
    !!value.order &&
    typeof value.order === "object" &&
    "order_id" in value.order &&
    typeof value.order.order_id === "string" &&
    "item" in value.order &&
    typeof value.order.item === "string"
  );
}

function isAgentResult(value: unknown): value is AgentResult {
  return (
    !!value &&
    typeof value === "object" &&
    "ok" in value &&
    typeof value.ok === "boolean" &&
    "events" in value &&
    Array.isArray(value.events) &&
    value.events.every(isAgentEvent) &&
    (!("order" in value) ||
      (typeof value.order === "object" &&
        value.order !== null &&
        "order_id" in value.order &&
        typeof value.order.order_id === "string" &&
        "item" in value.order &&
        typeof value.order.item === "string"))
  );
}

const mockCart: Cart = {
  title: "A little something for mum",
  items: [
    {
      id: "cake",
      name: "Celebration cake",
      usd: 24,
      qty: 1,
      shop: "shopa",
      sku: "cake-01",
    },
    {
      id: "wine",
      name: "A bottle of something lovely",
      usd: 18,
      qty: 1,
      shop: "shopb",
      sku: "wine-01",
    },
    {
      id: "candles",
      name: "Hand-poured candle",
      usd: 16,
      qty: 1,
      shop: "shopc",
      sku: "cand-01",
    },
    {
      id: "rice",
      name: "Dinner party rice",
      usd: 8,
      qty: 1,
      shop: "shopa",
      sku: "rice-01",
    },
  ],
};

async function post(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function readError(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return fallback;
}

export async function generateCart(prompt: string): Promise<Cart> {
  const response = await post("/api/cart/generate", { prompt });
  if (response.status === 404) return mockCart;
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(readError(payload, "We couldn't build that cart just yet."));
  }
  if (!isCart(payload)) {
    throw new Error("The cart response wasn't in the format we expected.");
  }
  return payload;
}

export async function createCheckout(
  cartData: string,
  itemId: string,
): Promise<string> {
  const response = await post("/api/checkout", { cartData, itemId });
  if (response.status === 404) {
    return `/c/${cartData}?paid=${encodeURIComponent(itemId)}`;
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(readError(payload, "Checkout couldn't start. Please try again."));
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    !("url" in payload) ||
    typeof payload.url !== "string"
  ) {
    throw new Error("Checkout returned an invalid link.");
  }
  const checkoutUrl = new URL(payload.url, window.location.origin);
  if (checkoutUrl.protocol !== "https:" && checkoutUrl.protocol !== "http:") {
    throw new Error("Checkout returned an unsafe link.");
  }
  return checkoutUrl.toString();
}

export async function runAgent(
  shop: Shop,
  itemId: string,
): Promise<AgentResult> {
  let response = await post("/api/agent/run", { shop, itemId });
  if (response.status === 404) {
    response = await post("/agent/run", { shop, itemId });
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(readError(payload, "The agent couldn't reach the shop."));
  }
  if (!isAgentResult(payload)) {
    throw new Error("The agent returned an invalid response.");
  }
  return payload;
}
