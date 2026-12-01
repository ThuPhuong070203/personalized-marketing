import React, { useState, useEffect } from 'react';
import { api, getImageUrl } from '../api';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  Link2,
  Search,
  ArrowRight,
  TrendingUp,
  Percent,
  Layers,
  Database,
  ShoppingCart,
  Check,
  ChevronLeft,
  ChevronRight,
  Sliders,
  Sparkles,
  Info
} from 'lucide-react';

export default function AssociationRules({ onAddToCart, cartItems = [] }) {
  const [rules, setRules] = useState([]);
  const [summary, setSummary] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Bộ lọc
  const [search, setSearch] = useState('');
  const [minConfidence, setMinConfidence] = useState(0.0);
  const [minLift, setMinLift] = useState(0); // hiện đủ 247 luật (FP-Growth đã lọc lift ≥ 1,8)
  const [sortBy, setSortBy] = useState('lift');
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const [addedRuleId, setAddedRuleId] = useState(null);

  const fetchRules = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getAssociationRules({
        search,
        minConfidence,
        minLift,
        sortBy,
        limit: pageSize,
        offset: page * pageSize,
      });
      setRules(res.rules || []);
      setTotal(res.total || 0);
      setSummary(res.summary || null);
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách luật kết hợp.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
  }, [search, minConfidence, minLift, sortBy, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(0);
    fetchRules();
  };

  const handleAddPairToCart = (rule) => {
    if (onAddToCart) {
      onAddToCart({
        stockcode: rule.antecedent_stockcode,
        description: rule.antecedent_description,
        image: rule.antecedent_image,
      });
      onAddToCart({
        stockcode: rule.consequent_stockcode,
        description: rule.consequent_description,
        image: rule.consequent_image,
      });
      setAddedRuleId(rule.id);
      setTimeout(() => setAddedRuleId(null), 1500);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div>
      {/* Header trang */}
      <div className="page-header">
        <div className="page-badge">
          <Link2 size={14} />
          <span>Market Basket Analysis • FP-Growth Algorithm</span>
        </div>
        <h1 className="page-title">Luật Kết Hợp Sản Phẩm (FP-Growth)</h1>
        <p className="page-desc">
          Khai phá các mô hình hành vi mua sắm đồng thời từ hàng triệu giao dịch thực tế.
          Khám phá những món đồ thời trang khách hàng có xu hướng mua kèm nhau với độ tin cậy và độ tăng vọt (Lift) cao.
        </p>
      </div>

      {/* Thẻ thống kê tổng quan */}
      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8' }}>
            <Database size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Tổng Luật Khai Phá</span>
            <span className="stat-value">{summary?.total_rules?.toLocaleString() || total.toLocaleString()}</span>
            <span className="stat-desc">Đạt ngưỡng Support & Lift</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(6, 182, 212, 0.15)', color: '#06b6d4' }}>
            <TrendingUp size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Độ Tăng (Lift) Cao Nhất</span>
            <span className="stat-value">{summary?.max_lift ? `${summary.max_lift.toFixed(1)}x` : '—'}</span>
            <span className="stat-desc">Gấp {summary?.max_lift ? summary.max_lift.toFixed(0) : '—'} lần mua ngẫu nhiên</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
            <Percent size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Độ Tin Cậy Trung Bình</span>
            <span className="stat-value">{summary?.avg_confidence ? `${(summary.avg_confidence * 100).toFixed(1)}%` : '—'}</span>
            <span className="stat-desc">Xác suất mua kèm sản phẩm B khi có A</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(244, 63, 94, 0.15)', color: '#fb7185' }}>
            <Layers size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Sản Phẩm Có Mua Kèm</span>
            <span className="stat-value">{summary?.total_items_with_bought_together || '—'}</span>
            <span className="stat-desc">Có luật kết hợp liên kết</span>
          </div>
        </div>
      </div>

      {/* Bảng điều khiển & Bộ lọc */}
      <div className="glass-card" style={{ marginBottom: '2rem' }}>
        <form onSubmit={handleSearchSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', alignItems: 'end' }}>
            {/* Tìm kiếm */}
            <div style={{ gridColumn: 'span 2' }}>
              <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.5rem', letterSpacing: '0.04em' }}>
                TÌM THEO TÊN HOẶC MÃ SẢN PHẨM
              </label>
              <div className="input-group">
                <Search size={18} className="input-icon" />
                <input
                  type="text"
                  className="input-field"
                  placeholder="Ví dụ: bikini, swimwear, trouser, blazer, 0854261002..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {/* Sắp xếp */}
            <div>
              <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.5rem', letterSpacing: '0.04em' }}>
                SẮP XẾP THEO
              </label>
              <select
                className="select-field"
                style={{ width: '100%' }}
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(0);
                }}
              >
                <option value="lift">Lift (Độ tăng mạnh nhất)</option>
                <option value="confidence">Confidence (Độ tin cậy cao nhất)</option>
                <option value="support">Support (Độ phổ biến cao nhất)</option>
              </select>
            </div>

            {/* Ngưỡng Confidence */}
            <div>
              <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.5rem', letterSpacing: '0.04em' }}>
                ĐỘ TIN CẬY (CONFIDENCE) ≥
              </label>
              <select
                className="select-field"
                style={{ width: '100%' }}
                value={minConfidence}
                onChange={(e) => {
                  setMinConfidence(parseFloat(e.target.value));
                  setPage(0);
                }}
              >
                <option value={0.0}>Tất cả (≥ 0%)</option>
                <option value={0.2}>≥ 20%</option>
                <option value={0.4}>≥ 40%</option>
                <option value={0.6}>≥ 60%</option>
                <option value={0.8}>≥ 80% (Rất cao)</option>
              </select>
            </div>

            {/* Nút lọc */}
            <div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <Sliders size={16} />
                <span>Áp Dụng Lọc</span>
              </button>
            </div>
          </div>
        </form>

        {/* Gợi ý tìm kiếm nhanh */}
        <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-card)', display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.825rem', color: 'var(--text-dim)', fontWeight: 600 }}>Cặp phối đồ nổi bật:</span>
          {['bikini', 'top', 'brief', 'trouser', 'blazer'].map((kw) => (
            <button
              key={kw}
              type="button"
              className="badge badge-neutral"
              style={{ cursor: 'pointer', padding: '0.35rem 0.75rem' }}
              onClick={() => {
                setSearch(kw);
                setPage(0);
              }}
            >
              #{kw}
            </button>
          ))}
          {search && (
            <button
              type="button"
              className="badge badge-risk"
              style={{ cursor: 'pointer', padding: '0.35rem 0.75rem' }}
              onClick={() => {
                setSearch('');
                setPage(0);
              }}
            >
              Xóa tìm kiếm
            </button>
          )}
        </div>
      </div>

      {/* Danh sách các luật kết hợp */}
      {loading ? (
        <LoadingSpinner text="Đang tải danh sách các luật kết hợp FP-Growth..." />
      ) : error ? (
        <div className="error-banner">
          <Info size={18} />
          <span>{error}</span>
        </div>
      ) : rules.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
          <Link2 size={36} style={{ margin: '0 auto 1rem', opacity: 0.5 }} />
          <h3>Không tìm thấy luật kết hợp phù hợp</h3>
          <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
            Hãy thử hạ thấp ngưỡng độ tin cậy hoặc nhập từ khóa tìm kiếm khác.
          </p>
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Hiển thị <strong style={{ color: 'var(--text-main)' }}>{rules.length}</strong> / <strong>{total}</strong> luật kết hợp
            </span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-dim)' }}>
              Trang {page + 1} / {totalPages || 1}
            </span>
          </div>

          <div className="rules-list">
            {rules.map((rule) => {
              const isAdded = addedRuleId === rule.id;
              return (
                <div key={rule.id} className="rule-card">
                  <div className="rule-products-flow">
                    {/* Sản phẩm Antecedent (Nếu mua A) */}
                    <div className="rule-item-box">
                      <img
                        src={getImageUrl(rule.antecedent_image)}
                        alt={rule.antecedent_description}
                        className="rule-item-img"
                        onError={(e) => {
                          e.target.src = getImageUrl('/images/placeholder.jpg');
                        }}
                      />
                      <div className="rule-item-info">
                        <span className="rule-role-tag antecedent-tag">NẾU MUA SẢN PHẨM A</span>
                        <div className="rule-item-code">Mã: {rule.antecedent_stockcode}</div>
                        <h4 className="rule-item-title" title={rule.antecedent_description}>
                          {rule.antecedent_description}
                        </h4>
                        <span className="badge badge-neutral" style={{ fontSize: '0.72rem', alignSelf: 'flex-start' }}>
                          {rule.antecedent_type || 'Thời trang'}
                        </span>
                      </div>
                    </div>

                    {/* Mũi tên & Chỉ số tương quan (Support, Confidence, Lift) */}
                    <div className="rule-metrics-bridge">
                      <div className="rule-arrow-circle">
                        <ArrowRight size={20} color="var(--primary-light)" />
                      </div>

                      <div className="metrics-pills">
                        <div className="metric-pill lift-pill" title={`Độ tăng: ${(rule.lift).toFixed(1)} lần`}>
                          <span className="metric-label">LIFT</span>
                          <span className="metric-value">{rule.lift.toFixed(1)}x</span>
                        </div>
                        <div className="metric-pill conf-pill" title={`Độ tin cậy: ${(rule.confidence * 100).toFixed(1)}%`}>
                          <span className="metric-label">CONFIDENCE</span>
                          <span className="metric-value">{(rule.confidence * 100).toFixed(0)}%</span>
                        </div>
                        <div className="metric-pill supp-pill" title={`Độ hỗ trợ: ${(rule.support * 100).toFixed(3)}%`}>
                          <span className="metric-label">SUPPORT</span>
                          <span className="metric-value">{(rule.support * 100).toFixed(2)}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Sản phẩm Consequent (Sẽ mua kèm B) */}
                    <div className="rule-item-box">
                      <img
                        src={getImageUrl(rule.consequent_image)}
                        alt={rule.consequent_description}
                        className="rule-item-img"
                        onError={(e) => {
                          e.target.src = getImageUrl('/images/placeholder.jpg');
                        }}
                      />
                      <div className="rule-item-info">
                        <span className="rule-role-tag consequent-tag">SẼ MUA KÈM SẢN PHẨM B</span>
                        <div className="rule-item-code">Mã: {rule.consequent_stockcode}</div>
                        <h4 className="rule-item-title" title={rule.consequent_description}>
                          {rule.consequent_description}
                        </h4>
                        <span className="badge badge-neutral" style={{ fontSize: '0.72rem', alignSelf: 'flex-start' }}>
                          {rule.consequent_type || 'Thời trang'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Giải thích câu văn ngôn ngữ tự nhiên */}
                  <div className="rule-footer">
                    <div className="rule-explanation">
                      <Sparkles size={16} color="var(--primary-light)" style={{ flexShrink: 0 }} />
                      <span>{rule.explanation}</span>
                    </div>

                    <button
                      type="button"
                      className={`btn ${isAdded ? 'btn-active' : 'btn-secondary'}`}
                      style={{ padding: '0.5rem 1rem', fontSize: '0.825rem', whiteSpace: 'nowrap' }}
                      onClick={() => handleAddPairToCart(rule)}
                      title="Thêm cả 2 sản phẩm A và B vào giỏ hàng demo"
                    >
                      {isAdded ? (
                        <>
                          <Check size={14} />
                          <span>Đã thêm cả 2!</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart size={14} />
                          <span>+ Thêm bộ đôi vào giỏ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Phân trang */}
          {totalPages > 1 && (
            <div className="pagination" style={{ marginTop: '2rem', display: 'flex', justifyContent: 'center', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft size={16} />
                <span>Trang trước</span>
              </button>
              <div style={{ display: 'flex', alignItems: 'center', padding: '0 1rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                Trang {page + 1} / {totalPages}
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Trang sau</span>
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
