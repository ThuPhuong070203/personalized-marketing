import React, { useState, useEffect } from 'react';
import { api, getImageUrl } from '../api';
import ProductCard from '../components/ProductCard';
import LoadingSpinner from '../components/LoadingSpinner';
import BoughtTogetherModal from '../components/BoughtTogetherModal';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Sparkles,
  Zap,
  Layers,
  ArrowRight,
  Search,
  PackageOpen,
  Info,
  CheckCircle2,
  Flame,
  Check
} from 'lucide-react';

// Các bộ sản phẩm mẫu để thử nghiệm nhanh
const SAMPLE_PACKS = [
  {
    name: 'Đồ Bơi & Đi Biển (Bikini Set)',
    tag: 'Đồ Bơi',
    items: [
      { stockcode: '0854261002', description: 'tropic like its hot top', image: '/images/0854261002.jpg' },
    ],
  },
  {
    name: 'Công Sở Nữ Thanh Lịch',
    tag: 'Công Sở',
    items: [
      { stockcode: '0762846006', description: 'lucy blouse', image: '/images/0762846006.jpg' },
    ],
  },
  {
    name: 'Quần Dài & Áo Phông Cơ Bản',
    tag: 'Cơ Bản',
    items: [
      { stockcode: '0803757001', description: 'bradley trousers', image: '/images/0803757001.jpg' },
    ],
  },
  {
    name: 'Đầm Dạo Phố & Hè',
    tag: 'Váy Đầm',
    items: [
      { stockcode: '0738417001', description: 'sally dress', image: '/images/0738417001.jpg' },
    ],
  },
];

export default function CartDemo({ cart = [], onAddToCart, onRemoveFromCart, onClearCart }) {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState('');

  // Modal mua cùng
  const [modalStockcode, setModalStockcode] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Lấy danh sách mã sản phẩm trong giỏ
  const cartStockcodes = cart.map((item) => String(item.stockcode));

  // Gọi API gợi ý thời gian thực mỗi khi giỏ hàng thay đổi
  useEffect(() => {
    let isCancelled = false;

    const fetchCartRecs = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await api.recommendForCart(cartStockcodes, 12);
        if (!isCancelled) {
          setRecommendations(res.recommendations || []);
        }
      } catch (err) {
        if (!isCancelled) {
          setError(err.message || 'Không thể sinh gợi ý theo giỏ hàng.');
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchCartRecs();

    return () => {
      isCancelled = true;
    };
  }, [JSON.stringify(cartStockcodes)]);

  // Tìm kiếm sản phẩm để thêm vào giỏ:
  // - Nhập mã sản phẩm (chuỗi số): tra trực tiếp sản phẩm đó (mọi sản phẩm đều tìm được).
  // - Nhập tên / loại sản phẩm: tìm trong các sản phẩm có luật kết hợp FP-Growth.
  const handleSearch = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    try {
      setSearching(true);
      setSearchMsg('');
      const found = [];
      const seen = new Set();
      const push = (stockcode, description, image) => {
        const sc = String(stockcode);
        if (!seen.has(sc)) {
          found.push({ stockcode: sc, description, image });
          seen.add(sc);
        }
      };

      // 1. Tra theo mã sản phẩm (cho phép thiếu số 0 ở đầu, vd 673677002)
      if (/^\d{6,10}$/.test(q)) {
        const code = q.padStart(10, '0');
        try {
          const p = await api.getProduct(code);
          if (p && p.stockcode) push(p.stockcode, p.description, p.image);
        } catch (err) {
          /* không có sản phẩm mã này */
        }
      }

      // 2. Tìm theo tên / loại sản phẩm trong luật kết hợp
      const res = await api.getAssociationRules({ search: q, limit: 6 });
      (res.rules || []).forEach((r) => {
        push(r.antecedent_stockcode, r.antecedent_description, r.antecedent_image);
        push(r.consequent_stockcode, r.consequent_description, r.consequent_image);
      });

      setSearchResults(found);
      if (found.length === 0) {
        setSearchMsg(
          /^\d+$/.test(q)
            ? 'Không có sản phẩm với mã này.'
            : 'Không tìm thấy. Tìm theo tên chỉ áp dụng cho sản phẩm có luật kết hợp; hãy thử nhập mã sản phẩm 10 số.'
        );
      }
    } catch (err) {
      console.error(err);
      setSearchMsg('Lỗi khi tìm kiếm, kiểm tra backend đã chạy chưa.');
    } finally {
      setSearching(false);
    }
  };

  const openBoughtTogether = (stockcode) => {
    setModalStockcode(stockcode);
    setIsModalOpen(true);
  };

  return (
    <div>
      {/* Header trang */}
      <div className="page-header">
        <div className="page-badge">
          <Zap size={14} />
          <span>Real-time Session Recommender Engine</span>
        </div>
        <h1 className="page-title">Giỏ Hàng Demo & Gợi Ý Thời Gian Thực</h1>
        <p className="page-desc">
          Mô phỏng trải nghiệm mua sắm sống động: thêm các món thời trang vào giỏ hàng và quan sát hệ thống
          AI cập nhật gợi ý tức thì dựa trên ma trận Item-CF, nội dung TF-IDF và luật kết hợp FP-Growth!
        </p>
      </div>

      <div className="cart-demo-layout">
        {/* Cột trái: Giỏ hàng & Bộ chọn sản phẩm */}
        <div className="cart-panel glass-card">
          <div className="cart-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <ShoppingCart size={20} color="var(--primary-light)" />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Giỏ Hàng Của Bạn</h3>
              <span className="badge badge-loyal" style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}>
                {cart.length} món
              </span>
            </div>

            {cart.length > 0 && (
              <button
                type="button"
                className="btn-clear-cart"
                onClick={onClearCart}
                title="Xóa toàn bộ sản phẩm khỏi giỏ hàng"
              >
                <Trash2 size={15} />
                <span>Xóa hết</span>
              </button>
            )}
          </div>

          {/* Trạng thái giỏ hàng rỗng */}
          {cart.length === 0 ? (
            <div className="empty-cart-state">
              <PackageOpen size={48} className="empty-cart-icon" />
              <h4 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Giỏ hàng hiện đang trống</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '320px', margin: '0.35rem auto 1.25rem' }}>
                Thêm một món đồ bên dưới để kích hoạt thuật toán gợi ý thời gian thực.
              </p>

              {/* Thêm nhanh gói mẫu */}
              <div style={{ width: '100%', textAlign: 'left' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Thêm nhanh sản phẩm mẫu:
                </span>
                <div className="sample-pack-list">
                  {SAMPLE_PACKS.map((pack) => (
                    <button
                      key={pack.name}
                      type="button"
                      className="sample-pack-btn"
                      onClick={() => {
                        pack.items.forEach((it) => onAddToCart(it));
                      }}
                    >
                      <Plus size={15} color="var(--primary-light)" />
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>{pack.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Bao gồm: {pack.items.map((i) => i.description).join(', ')}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div>
              {/* Danh sách các sản phẩm đang có trong giỏ */}
              <div className="cart-items-list">
                {cart.map((item) => (
                  <div key={item.stockcode} className="cart-item-row">
                    <img
                      src={getImageUrl(item.image)}
                      alt={item.description}
                      className="cart-item-thumb"
                      onError={(e) => {
                        e.target.src = getImageUrl('/images/placeholder.jpg');
                      }}
                    />
                    <div className="cart-item-info">
                      <div className="cart-item-code">MÃ: {item.stockcode}</div>
                      <h4 className="cart-item-title" title={item.description}>
                        {item.description}
                      </h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '4px' }}>
                        <button
                          type="button"
                          className="link-subtle"
                          style={{ fontSize: '0.74rem', color: 'var(--primary-light)', cursor: 'pointer' }}
                          onClick={() => openBoughtTogether(item.stockcode)}
                        >
                          Xem mua kèm
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-remove-item"
                      onClick={() => onRemoveFromCart(item.stockcode)}
                      title="Xóa món này khỏi giỏ"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Tóm tắt giỏ hàng */}
              <div className="cart-summary-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: '4px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Số lượng sản phẩm:</span>
                  <strong>{cart.length} món khác nhau</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Thuật toán kích hoạt:</span>
                  <span className="badge badge-loyal" style={{ fontSize: '0.72rem' }}>
                    Item-CF + TF-IDF + FP-Growth
                  </span>
                </div>
              </div>

              {/* Thêm nhanh thêm sản phẩm mẫu khác */}
              <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-card)' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                  Thêm tiếp món mẫu khác:
                </span>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {SAMPLE_PACKS.map((pack) => {
                    const sample = pack.items[0];
                    const isAdded = cart.some((c) => String(c.stockcode) === String(sample.stockcode));
                    return (
                      <button
                        key={pack.name}
                        type="button"
                        className={`badge ${isAdded ? 'badge-loyal' : 'badge-neutral'}`}
                        style={{ cursor: 'pointer', padding: '0.35rem 0.65rem' }}
                        disabled={isAdded}
                        onClick={() => onAddToCart(sample)}
                      >
                        {isAdded ? '✓ ' : '+ '}
                        {sample.description}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Ô tìm kiếm thêm sản phẩm vào giỏ */}
          <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-card)' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              TÌM THÊM SẢN PHẨM KHÁC VÀO GIỎ
            </label>
            <form onSubmit={handleSearch}>
              <div className="input-group">
                <Search size={16} className="input-icon" />
                <input
                  type="text"
                  className="input-field"
                  style={{ fontSize: '0.88rem', padding: '0.7rem 1rem 0.7rem 2.6rem' }}
                  placeholder="Nhập mã (vd 0673677002) hoặc tên, rồi Enter"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </form>

            {searching && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '0.5rem' }}>Đang tìm...</div>
            )}
            {!searching && searchMsg && (
              <div style={{ fontSize: '0.78rem', color: '#fda4af', marginTop: '0.5rem' }}>{searchMsg}</div>
            )}

            {/* Kết quả tìm kiếm nhanh */}
            {searchResults.length > 0 && (
              <div className="quick-search-results">
                {searchResults.map((it) => {
                  const isInCart = cart.some((c) => String(c.stockcode) === String(it.stockcode));
                  return (
                    <div key={it.stockcode} className="quick-result-item">
                      <img
                        src={getImageUrl(it.image)}
                        alt={it.description}
                        className="quick-result-img"
                        onError={(e) => {
                          e.target.src = getImageUrl('/images/placeholder.jpg');
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>MÃ: {it.stockcode}</div>
                        <div style={{ fontSize: '0.825rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {it.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn-card-action ${isInCart ? 'btn-in-cart' : 'btn-add-cart'}`}
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                        disabled={isInCart}
                        onClick={() => onAddToCart(it)}
                      >
                        {isInCart ? 'Đã thêm' : '+ Thêm'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Cột phải: Gợi ý thời gian thực cập nhật theo giỏ */}
        <div className="recs-panel">
          <div className="glass-card" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div className="live-pulse-container">
                <span className="live-pulse-dot" />
              </div>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>Gợi Ý Thông Minh Cập Nhật Theo Giỏ Hàng</span>
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {cart.length === 0
                    ? 'Đang hiển thị các sản phẩm xu hướng nổi bật toàn hệ thống (Cold-start giỏ hàng)'
                    : `Tự động tối ưu hóa cho ${cart.length} sản phẩm hiện có trong giỏ hàng`}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="badge badge-new" style={{ fontSize: '0.75rem', padding: '0.3rem 0.75rem' }}>
                <Sparkles size={12} style={{ marginRight: '4px' }} />
                Real-Time Session
              </span>
            </div>
          </div>

          {error && (
            <div className="error-banner">
              <Info size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <LoadingSpinner text="Đang tính toán ma trận tương tác giỏ hàng và sinh gợi ý..." />
          ) : (
            <div className="product-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))' }}>
              {recommendations.map((item, idx) => {
                const isInCart = cart.some((c) => String(c.stockcode) === String(item.stockcode));
                return (
                  <ProductCard
                    key={item.stockcode}
                    stockcode={item.stockcode}
                    description={item.description}
                    score={item.score}
                    image={item.image}
                    rank={idx + 1}
                    reason={item.reason}
                    reasonType={item.reason_type}
                    onAddToCart={onAddToCart}
                    onViewBoughtTogether={openBoughtTogether}
                    isInCart={isInCart}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal thường được mua cùng */}
      <BoughtTogetherModal
        stockcode={modalStockcode}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onAddToCart={onAddToCart}
        cartItems={cart}
      />
    </div>
  );
}
