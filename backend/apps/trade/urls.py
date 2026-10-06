from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    RFQRequestViewSet, RFQQuoteViewSet, TradeOrderViewSet,
    OrderMilestoneViewSet, OrderDocumentViewSet, PaymentTrackingViewSet,
    KnowledgeArticleViewSet, ArabOpportunityViewSet, SupplierCatalogViewSet
)

router = DefaultRouter()
router.register(r'rfq-requests', RFQRequestViewSet, basename='rfq-request')
router.register(r'rfq-quotes', RFQQuoteViewSet, basename='rfq-quote')
router.register(r'trade-orders', TradeOrderViewSet, basename='trade-order')
router.register(r'order-milestones', OrderMilestoneViewSet, basename='order-milestone')
router.register(r'order-documents', OrderDocumentViewSet, basename='order-document')
router.register(r'payment-tracking', PaymentTrackingViewSet, basename='payment-tracking')
router.register(r'knowledge-articles', KnowledgeArticleViewSet, basename='knowledge-article')
router.register(r'arab-opportunities', ArabOpportunityViewSet, basename='arab-opportunity')
router.register(r'supplier-catalog', SupplierCatalogViewSet, basename='supplier-catalog')

urlpatterns = [
    path('', include(router.urls)),
]
