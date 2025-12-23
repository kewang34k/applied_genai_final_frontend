/**
 * Shopping Cart Component
 * Displays cart items, quantity controls, and checkout
 */

import React, { useState } from 'react';
import { useCart } from '../context/CartContext';
import '../styles/ShoppingCart.css';

export const ShoppingCart: React.FC = () => {
  const {
    items,
    removeFromCart,
    updateQuantity,
    clearCart,
    getTotalItems,
    getTotalPrice,
  } = useCart();

  const [isOpen, setIsOpen] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const handleCheckout = () => {
    setIsCheckingOut(true);
    // Simulate checkout process
    setTimeout(() => {
      alert(`Checkout complete! Total: $${getTotalPrice().toFixed(2)}`);
      clearCart();
      setIsCheckingOut(false);
      setIsOpen(false);
    }, 1500);
  };

  const totalItems = getTotalItems();
  const totalPrice = getTotalPrice();

  return (
    <>
      {/* Cart Icon Button */}
      <button
        className="cart-icon-button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Shopping cart"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
        {totalItems > 0 && <span className="cart-badge">{totalItems}</span>}
      </button>

      {/* Cart Drawer */}
      {isOpen && (
        <div className="cart-overlay" onClick={() => setIsOpen(false)}>
          <div className="cart-drawer" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="cart-header">
              <h2>Shopping Cart</h2>
              <button
                className="cart-close-button"
                onClick={() => setIsOpen(false)}
                aria-label="Close cart"
              >
                ✕
              </button>
            </div>

            {/* Cart Items */}
            <div className="cart-items">
              {items.length === 0 ? (
                <div className="cart-empty">
                  <p>Your cart is empty</p>
                  <p className="cart-empty-subtitle">
                    Add items using the voice assistant!
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <div key={item.id} className="cart-item">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="cart-item-image"
                      />
                    )}
                    <div className="cart-item-details">
                      <h3 className="cart-item-name">{item.name}</h3>
                      {item.description && (
                        <p className="cart-item-description">
                          {item.description.substring(0, 60)}...
                        </p>
                      )}
                      <p className="cart-item-price">
                        ${item.price.toFixed(2)} each
                      </p>

                      {/* Quantity Controls */}
                      <div className="cart-item-quantity">
                        <button
                          onClick={() =>
                            updateQuantity(item.id, item.quantity - 1)
                          }
                          className="quantity-button"
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="quantity-value">{item.quantity}</span>
                        <button
                          onClick={() =>
                            updateQuantity(item.id, item.quantity + 1)
                          }
                          className="quantity-button"
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>

                      <p className="cart-item-subtotal">
                        Subtotal: ${(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>

                    {/* Remove Button */}
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="cart-item-remove"
                      aria-label="Remove item"
                    >
                      🗑️
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="cart-footer">
                <div className="cart-total">
                  <span className="cart-total-label">Total:</span>
                  <span className="cart-total-price">
                    ${totalPrice.toFixed(2)}
                  </span>
                </div>
                <div className="cart-total-items">
                  {totalItems} {totalItems === 1 ? 'item' : 'items'}
                </div>

                <div className="cart-actions">
                  <button
                    onClick={clearCart}
                    className="cart-button cart-button-secondary"
                  >
                    Clear Cart
                  </button>
                  <button
                    onClick={handleCheckout}
                    className="cart-button cart-button-primary"
                    disabled={isCheckingOut}
                  >
                    {isCheckingOut ? 'Processing...' : 'Checkout'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
