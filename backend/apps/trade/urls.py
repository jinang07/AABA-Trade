from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    RFQRequestViewSet, RFQQuoteViewSet, RFQUnlockViewSet,
    KnowledgeArticleViewSet, ArabOpportunityViewSet, SupplierCatalogViewSet,
    NotificationViewSet, LeadQualificationDeskViewSet, SupplierReviewViewSet,
    AdminMetricsView, AdminRecordDealView,
    CreatePaymentOrderView, CreatePaymentLinkView, VerifyPaymentView, RazorpayWebhookView,
    download_apk
)

router = DefaultRouter()
router.register(r'rfq-requests', RFQRequestViewSet, basename='rfq-request')
router.register(r'rfq-quotes', RFQQuoteViewSet, basename='rfq-quote')
router.register(r'rfq-unlocks', RFQUnlockViewSet, basename='rfq-unlock')
router.register(r'knowledge-articles', KnowledgeArticleViewSet, basename='knowledge-article')
router.register(r'arab-opportunities', ArabOpportunityViewSet, basename='arab-opportunity')
router.register(r'supplier-catalog', SupplierCatalogViewSet, basename='supplier-catalog')
router.register(r'notifications', NotificationViewSet, basename='notification')
router.register(r'lead-desks', LeadQualificationDeskViewSet, basename='lead-desk')
router.register(r'supplier-reviews', SupplierReviewViewSet, basename='supplier-review')

urlpatterns = [
    path('download-apk/', download_apk, name='download-apk'),
    path('admin/metrics/', AdminMetricsView.as_view(), name='admin-metrics'),
    path('admin/record-deal/', AdminRecordDealView.as_view(), name='admin-record-deal'),
    path('payments/create-order/', CreatePaymentOrderView.as_view(), name='payment-create-order'),
    path('payments/create-payment-link/', CreatePaymentLinkView.as_view(), name='payment-create-link'),
    path('payments/verify-payment/', VerifyPaymentView.as_view(), name='payment-verify'),
    path('payments/webhook/', RazorpayWebhookView.as_view(), name='payment-webhook'),
    path('', include(router.urls)),
]
