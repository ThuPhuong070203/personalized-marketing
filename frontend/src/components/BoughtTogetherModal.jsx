import React, { useState, useEffect } from 'react';
import { api, getImageUrl } from '../api';
import { X, Link2, Sparkles, ShoppingCart, Check, AlertCircle } from 'lucide-react';
import LoadingSpinner from './LoadingSpinner';

export default function BoughtTogetherModal({
  stockcode,
  isOpen,
  onClose,
  onAddToCart,
  cartItems = [],
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && stockcode) {
      loadBoughtTogether(stockcode);
    } else {
      setData(null);
      setError(null);
    }
  }, [isOpen, stockcode]);

  const loadBoughtTogether = async (code) => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getBoughtTogether(code);
      setData(res);
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách sản phẩm mua cùng.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div className="brand-icon" style={{ width: '34px', height: '34px' }}>
              <Link2 size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Thường Được Mua Cùng</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Khai phá từ giỏ hàng thực tế bằng thuật toán FP-Growth & Lọc cộng tác
              </p>
            </div>
          </div>
          <button className="btn-icon-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <LoadingSpinner text="Đang tra cứu các sản phẩm thường mua cùng..." />
          ) : error ? (
            <div className="error-banner">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          ) : data ? (
            <div>
              {/* Thông tin sản phẩm gốc */}
              {data.product && (
                <div className="base-product-card">
                  <img
                    src={getImageUrl(data.product.image)}
                    alt={data.product.description}
                    className="base-product-img"
                    onError={(e) => {
                      e.target.src = getImageUrl('/images/placeholder.jpg');
                    }}
                  />
                  <div>
                    <span className="badge badge-neutral" style={{ fontSize: '0.72rem' }}>
                      Sản phẩm đang xem • Mã: {data.product.stockcode}
                    </span>
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 700, margin: '4px 0 2px' }}>
                      {data.product.description}
                    </h4>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Loại: {data.product.product_type || 'Thời trang'}
                    </span>
                  </div>
                </div>
              )}

              {/* Danh sách các sản phẩm thường mua kèm */}
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Đề xuất phối đồ & Mua kèm ({data.items?.length || 0} sản phẩm)
              </h4>

              {data.items && data.items.length > 0 ? (
                <div className="bought-together-grid">
                  {data.items.map((item) => {
                    const isInCart = cartItems.some((c) => (c.stockcode || c) === item.stockcode);
                    return (
                      <div key={item.stockcode} className="bought-together-item">
                        <img
                          src={getImageUrl(item.image)}
                          alt={item.description}
                          className="bought-together-thumb"
                          onError={(e) => {
                            e.target.src = getImageUrl('/images/placeholder.jpg');
                          }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {item.lift > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '2px' }}>
                              <span className="badge badge-new" style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem' }}>
                                Lift {item.lift}x
                              </span>
                              <span className="badge badge-loyal" style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem' }}>
                                Độ tin cậy {(item.confidence * 100).toFixed(0)}%
                              </span>
                            </div>
                          )}
                          <h5 className="product-title" style={{ fontSize: '0.88rem', margin: '3px 0' }} title={item.description}>
                            {item.description}
                          </h5>
                          <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginBottom: '0.5rem' }}>
                            {item.reason}
                          </p>
                          <button
                            type="button"
                            className={`btn-card-action ${isInCart ? 'btn-in-cart' : 'btn-add-cart'}`}
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                            onClick={() => onAddToCart && onAddToCart(item)}
                          >
                            {isInCart ? (
                              <>
                                <Check size={13} />
                                <span>Đã có trong giỏ</span>
                              </>
                            ) : (
                              <>
                                <ShoppingCart size={13} />
                                <span>+ Thêm vào giỏ</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-dim)' }}>
                  Chưa phát hiện luật kết hợp riêng cho sản phẩm này.
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
