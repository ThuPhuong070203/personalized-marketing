import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Overview from './pages/Overview';
import Customers from './pages/Customers';
import Recommend from './pages/Recommend';
import CartDemo from './pages/CartDemo';
import AssociationRules from './pages/AssociationRules';
import Metrics from './pages/Metrics';

const CART_STORAGE_KEY = 'pm_demo_cart_items';

export default function App() {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
      console.error('Không thể lưu giỏ hàng vào localStorage:', e);
    }
  }, [cart]);

  const handleAddToCart = (product) => {
    setCart((prev) => {
      const sc = String(product.stockcode);
      if (prev.some((item) => String(item.stockcode) === sc)) {
        return prev;
      }
      return [
        ...prev,
        {
          stockcode: sc,
          description: product.description || `Sản phẩm ${sc}`,
          image: product.image || '/images/placeholder.jpg',
        },
      ];
    });
  };

  const handleRemoveFromCart = (stockcode) => {
    setCart((prev) => prev.filter((item) => String(item.stockcode) !== String(stockcode)));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  return (
    <div className="app-container">
      <Navbar cartCount={cart.length} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/customers" element={<Customers onAddToCart={handleAddToCart} cart={cart} />} />
          <Route path="/recommend" element={<Recommend onAddToCart={handleAddToCart} cart={cart} />} />
          <Route
            path="/cart"
            element={
              <CartDemo
                cart={cart}
                onAddToCart={handleAddToCart}
                onRemoveFromCart={handleRemoveFromCart}
                onClearCart={handleClearCart}
              />
            }
          />
          <Route
            path="/association-rules"
            element={<AssociationRules onAddToCart={handleAddToCart} cartItems={cart} />}
          />
          <Route path="/metrics" element={<Metrics />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer
        style={{
          borderTop: '1px solid var(--border-card)',
          padding: '1.75rem 1.5rem',
          textAlign: 'center',
          color: 'var(--text-dim)',
          fontSize: '0.85rem',
          background: 'rgba(7, 10, 19, 0.8)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <p style={{ fontWeight: 600, color: 'var(--text-muted)' }}>
          Đồ án Big Data: Personalized Marketing – Phân Cụm Khách Hàng (RFM + K-Means), Gợi Ý Cá Nhân Hóa & Khai Phá Giỏ Hàng (FP-Growth)
        </p>
        <p style={{ fontSize: '0.78rem', marginTop: '4px', opacity: 0.7 }}>
          Bộ dữ liệu H&M Fashion Recommendation • FastAPI Backend & React Vite Frontend
        </p>
      </footer>
    </div>
  );
}
