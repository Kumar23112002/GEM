import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useCart } from './CartContext';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);

function getWishlistStorageKey(user) {
  if (!user) return 'goeazy_wishlist_guest';
  const idPart = (user.id || user.email || 'user').toString().trim().toLowerCase();
  return `goeazy_wishlist_${idPart}`;
}

export function WishlistProvider({ children }) {
  const { showToast } = useCart();
  const { currentUser } = useAuth();
  const storageKey = getWishlistStorageKey(currentUser);
  const loadedKeyRef = useRef(storageKey);

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Reload isolated per-user wishlist whenever the logged-in account changes
  useEffect(() => {
    try {
      localStorage.removeItem('goeazy_wishlist');
    } catch (e) {}
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed = saved ? JSON.parse(saved) : [];
      loadedKeyRef.current = storageKey;
      setWishlist(Array.isArray(parsed) ? parsed : []);
    } catch (e) {
      loadedKeyRef.current = storageKey;
      setWishlist([]);
    }
  }, [storageKey]);

  useEffect(() => {
    if (loadedKeyRef.current !== storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(wishlist));
    } catch (e) {
      console.error('Failed to save wishlist to localStorage', e);
    }
  }, [wishlist, storageKey]);

  const addToWishlist = (product) => {
    setWishlist((prev) => {
      if (prev.some((item) => item.id === product.id)) {
        return prev;
      }
      return [...prev, product];
    });
    if (showToast) {
      showToast(`"${product.title}" added to your wishlist!`, 'success');
    }
  };

  const removeFromWishlist = (productId) => {
    setWishlist((prev) => prev.filter((item) => item.id !== productId));
    if (showToast) {
      showToast('Item removed from wishlist', 'info');
    }
  };

  const isInWishlist = (productId) => {
    return wishlist.some((item) => item.id === productId);
  };

  const toggleWishlist = (product) => {
    if (isInWishlist(product.id)) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product);
    }
  };

  const clearWishlist = () => {
    setWishlist([]);
    localStorage.removeItem(storageKey);
    if (showToast) {
      showToast('Wishlist cleared', 'info');
    }
  };

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        wishlistCount: wishlist.length,
        addToWishlist,
        removeFromWishlist,
        isInWishlist,
        toggleWishlist,
        clearWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used inside WishlistProvider');
  }
  return ctx;
}

