"use client";

import { Input } from "@/components/ui/input";
import { websiteCopy } from "../data/copy";
import { MAX_CART_QUANTITY } from "../lib/cart";

export function QuantitySelector({
  value,
  onChange,
  label = websiteCopy.quantity.label,
}: {
  value: number;
  onChange: (quantity: number) => void;
  label?: string;
}) {
  return (
    <div className="quantity-selector website-quantity">
      <button
        type="button"
        className="quantity-selector__button"
        aria-label={websiteCopy.quantity.decrease(label)}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <Input
        className="quantity-selector__input"
        type="number"
        inputMode="numeric"
        aria-label={label}
        min={1}
        max={MAX_CART_QUANTITY}
        value={value}
        onChange={(event) => {
          const quantity = Number(event.target.value);
          if (Number.isInteger(quantity))
            onChange(Math.max(1, Math.min(MAX_CART_QUANTITY, quantity)));
        }}
      />
      <button
        type="button"
        className="quantity-selector__button"
        aria-label={websiteCopy.quantity.increase(label)}
        disabled={value >= MAX_CART_QUANTITY}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
