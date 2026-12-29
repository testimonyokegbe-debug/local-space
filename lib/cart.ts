// the cart is remembered in the buyer's browser
export type CartItem = {
  key: string; // product id, plus sub product name if any
  productId: string;
  name: string;
  option: string;
  price: number;
  image: string | null;
  stock: number;
  quantity: number;
  storeName: string;
};

const KEY = "localspace-cart";

export const getCart = (): CartItem[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

export const saveCart = (items: CartItem[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("cart-changed"));
  } catch {
    // storage is full or blocked
  }
};

export const addToCart = (item: Omit<CartItem, "quantity">) => {
  const cart = getCart();
  const found = cart.find((c) => c.key === item.key);

  if (found) {
    found.quantity = Math.min(found.quantity + 1, item.stock);
  } else {
    cart.push({ ...item, quantity: 1 });
  }

  saveCart(cart);
};