import React, { useState, useEffect } from 'react';
import { getImageUrl } from '../api';
import {
  ShoppingCart,
  Check,
  Sparkles,
  Link2,
  Flame,
  Layers,
  Lightbulb,
  ExternalLink
} from 'lucide-react';

export default function ProductCard({
  stockcode,
  description,
  score,
  image,
  rank,
  reason,
  reasonType,
  onAddToCart,
  onViewBoughtTogether,
  isInCart = false,
}) {
  const [imgSrc, setImgSrc] = useState(getImageUrl(image));
  const [hasError, setHasError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setImgSrc(getImageUrl(image));
    setHasError(false);
  }, [image]);

  const handleImageError = () => {
    if (!hasError) {
      setHasError(true);
      setImgSrc(getImageUrl('/images/placeholder.jpg'));
    }
  };

  const handleAdd = (e) => {
    e.stopPropagation();
    if (onAddToCart) {
      onAddToCart({
        stockcode,
        description,
        image,
        score
      });
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1500);
    }
  };

  const percentage = Math.round((score || 0) * 100);

  // Icon và style tương ứng theo loại lý do
  const getReasonIcon = () => {
    switch (reasonType) {
      case 'bought_together':
      case 'association_rule':
        return <Link2 size={13} color="#38bdf8" />;
      case 'item_cf':
        return <Sparkles size={13} color="#a855f7" />;
      case 'content':
        return <Layers size={13} color="#ec4899" />;
      case 'cluster_popular':
        return <Flame size={13} color="#f59e0b" />;
      default:
        return <Lightbulb size={13} color="#10b981" />;
    }
  };

  const getReasonBadgeClass = () => {
    switch (reasonType) {
      case 'bought_together':
      case 'association_rule':
        return 'product-reason reason-cluster';
      case 'item_cf':
        return 'product-reason';
      case 'content':
        return 'product-reason reason-profile';
      case 'cluster_popular':
      case 'popularity':
        return 'product-reason reason-popular';
      default:
        return 'product-reason';
    }
  };

  return (
    <div className="product-card">
      <div className="product-image-container">
        <img
          src={imgSrc}
          alt={description}
          className="product-image"
          onError={handleImageError}
          loading="lazy"
        />

        {rank !== undefined && (
          <div className="product-rank-pill">
            #{rank}
          </div>
        )}

        {score !== undefined && (
          <div className="product-score-badge">
            {(score * 100).toFixed(0)}% khớp
          </div>
        )}
      </div>

      <div className="product-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
          <span className="product-stockcode">MÃ: {stockcode}</span>
        </div>

        <h4 className="product-title" title={description}>
          {description}
        </h4>

        {/* Khối Giải thích gợi ý (Feature 1) */}
        {reason && (
          <div className={getReasonBadgeClass()} title={reason}>
            <span className="product-reason-icon">{getReasonIcon()}</span>
            <span className="product-reason-text">
              {reason}
            </span>
          </div>
        )}

        {/* Thanh điểm số độ phù hợp */}
        {score !== undefined && (
          <div className="product-footer">
            <div className="score-bar-bg" title={`Độ tin cậy tương đồng: ${(score * 100).toFixed(1)}%`}>
              <div
                className="score-bar-fill"
                style={{ width: `${Math.max(8, Math.min(100, percentage))}%` }}
              />
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              {percentage}%
            </span>
          </div>
        )}

        {/* Thanh nút hành động nhanh: Thêm vào giỏ & Xem mua kèm */}
        <div className="product-card-actions">
          {onAddToCart && (
            <button
              type="button"
              className={`btn-card-action ${isInCart || justAdded ? 'btn-in-cart' : 'btn-add-cart'}`}
              onClick={handleAdd}
              title={isInCart ? 'Sản phẩm đã có trong giỏ hàng' : 'Thêm vào giỏ hàng demo'}
            >
              {justAdded ? (
                <>
                  <Check size={14} />
                  <span>Đã thêm!</span>
                </>
              ) : isInCart ? (
                <>
                  <Check size={14} />
                  <span>Trong giỏ</span>
                </>
              ) : (
                <>
                  <ShoppingCart size={14} />
                  <span>+ Giỏ hàng</span>
                </>
              )}
            </button>
          )}

          {onViewBoughtTogether && (
            <button
              type="button"
              className="btn-card-action btn-bought-together"
              onClick={(e) => {
                e.stopPropagation();
                onViewBoughtTogether(stockcode, description);
              }}
              title="Khám phá các sản phẩm thường được mua cùng theo luật kết hợp FP-Growth"
            >
              <Link2 size={14} />
              <span>Mua cùng</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
