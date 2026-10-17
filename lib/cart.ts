export type Shop = "shopa" | "shopb" | "shopc";

export type CartItem = {
  id: string;
  name: string;
  usd: number;
  qty: number;
  shop: Shop;
  sku: string;
};

export type Cart = {
  title: string;
  items: CartItem[];
};

const shops: Shop[] = ["shopa", "shopb", "shopc"];

export function isCart(value: unknown): value is Cart {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { title?: unknown; items?: unknown };

  return (
    typeof candidate.title === "string" &&
    candidate.title.trim().length > 0 &&
    Array.isArray(candidate.items) &&
    candidate.items.length > 0 &&
    candidate.items.every((item: unknown) => {
      if (!item || typeof item !== "object") return false;
      const entry = item as Record<string, unknown>;
      return (
        typeof entry.id === "string" &&
        entry.id.length > 0 &&
        typeof entry.name === "string" &&
        entry.name.trim().length > 0 &&
        typeof entry.usd === "number" &&
        Number.isFinite(entry.usd) &&
        entry.usd >= 0 &&
        typeof entry.qty === "number" &&
        Number.isInteger(entry.qty) &&
        entry.qty > 0 &&
        shops.includes(entry.shop as Shop) &&
        typeof entry.sku === "string"
      );
    }) &&
    new Set(candidate.items.map((item: CartItem) => item.id)).size ===
      candidate.items.length
  );
}

export function encodeCart(cart: Cart): string {
  const bytes = new TextEncoder().encode(JSON.stringify(cart));
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function decodeCart(data: string): Cart | null {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8"),
    );
    return isCart(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
