import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  PieChart,
  Users,
  Sparkles,
  BarChart3,
  ShoppingBag,
  ShoppingCart,
  Link2
} from 'lucide-react';

export default function Navbar({ cartCount = 0 }) {
  return (
    <header className="navbar">
      <div className="nav-inner">
        <NavLink to="/" className="nav-brand">
          <div className="brand-icon">
            <Sparkles size={20} />
          </div>
          <div>
            <span>Personalized</span>
            <span style={{ color: 'var(--primary-light)', marginLeft: '4px' }}>Marketing</span>
          </div>
        </NavLink>

        <nav className="nav-links">
          <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
            <PieChart size={17} />
            <span>Phân Cụm</span>
          </NavLink>

          <NavLink to="/customers" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Users size={17} />
            <span>Khách Hàng</span>
          </NavLink>

          <NavLink to="/recommend" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <ShoppingBag size={17} />
            <span>Gợi Ý Cá Nhân</span>
          </NavLink>

          <NavLink to="/cart" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <ShoppingCart size={17} />
              {cartCount > 0 && (
                <span className="nav-cart-badge">
                  {cartCount}
                </span>
              )}
            </div>
            <span>Giỏ Hàng Demo</span>
          </NavLink>

          <NavLink to="/association-rules" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Link2 size={17} />
            <span>Luật Kết Hợp</span>
          </NavLink>

          <NavLink to="/metrics" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <BarChart3 size={17} />
            <span>Đánh Giá Mô Hình</span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
