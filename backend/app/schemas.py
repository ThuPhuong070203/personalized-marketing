"""
Pydantic schemas định nghĩa dữ liệu đầu vào và đầu ra cho API (backend/app/schemas.py).
"""

from pydantic import BaseModel, Field
from typing import Any


class HealthResponse(BaseModel):
    status: str = "ok"


class RecentPurchase(BaseModel):
    stockcode: str
    description: str
    quantity: int
    total_price: float
    invoice_date: str
    image: str


class CustomerSummary(BaseModel):
    customer_id: int
    cluster_name: str
    monetary: float


class CustomerDetail(BaseModel):
    customer_id: int
    recency: int
    frequency: int
    monetary: float
    cluster_id: int
    cluster_name: str
    recent_purchases: list[RecentPurchase]


class ClusterItem(BaseModel):
    id: int
    name: str
    size: int
    pct: float
    mean_recency: float
    mean_frequency: float
    mean_monetary: float
    description: str
    campaign: str


class ProductRecommendItem(BaseModel):
    stockcode: str
    description: str
    score: float
    image: str
    reason: str | None = None
    reason_type: str | None = None
    related_stockcode: str | None = None


class ClusterDetail(BaseModel):
    cluster: ClusterItem
    top_products: list[ProductRecommendItem]


class ClusterPoint(BaseModel):
    customer_id: int
    cluster: int
    x: float
    y: float


class ProductDetail(BaseModel):
    stockcode: str
    description: str
    n_purchases: int
    image: str
    product_type: str | None = None


class ClusterBrief(BaseModel):
    id: int | None = None
    name: str | None = None


class RecommendResponse(BaseModel):
    customer_id: int
    cluster: ClusterBrief | None = None
    model: str
    cold_start: bool
    items: list[ProductRecommendItem]


class MetricsResponse(BaseModel):
    clustering: dict[str, Any]
    recommenders: dict[str, Any]


class AssociationRuleItem(BaseModel):
    id: int
    antecedent_stockcode: str
    antecedent_description: str
    antecedent_image: str
    antecedent_type: str | None = None
    consequent_stockcode: str
    consequent_description: str
    consequent_image: str
    consequent_type: str | None = None
    support: float
    confidence: float
    lift: float
    explanation: str | None = None


class AssociationRulesResponse(BaseModel):
    total: int
    limit: int
    offset: int
    summary: dict[str, Any]
    rules: list[AssociationRuleItem]


class BoughtTogetherItem(BaseModel):
    stockcode: str
    description: str
    image: str
    product_type: str | None = None
    confidence: float
    lift: float
    support: float
    reason: str


class BoughtTogetherResponse(BaseModel):
    stockcode: str
    product: ProductDetail | None = None
    items: list[BoughtTogetherItem]


class CartRecommendRequest(BaseModel):
    cart_items: list[str] = Field(..., description="Danh sách mã sản phẩm (stockcodes) trong giỏ hàng")
    top_k: int = Field(10, ge=1, le=50)
    cluster_id: int | None = None


class CartRecommendResponse(BaseModel):
    cart_count: int
    cart_items: list[ProductDetail]
    recommendations: list[ProductRecommendItem]
