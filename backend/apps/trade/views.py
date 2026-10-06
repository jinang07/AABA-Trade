import uuid
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from .models import (
    RFQRequest, RFQQuote, TradeOrder, OrderMilestone,
    OrderDocument, PaymentTracking, KnowledgeArticle,
    ArabOpportunity, SupplierCatalog
)
from .serializers import (
    RFQRequestSerializer, RFQQuoteSerializer, TradeOrderSerializer,
    OrderMilestoneSerializer, OrderDocumentSerializer, PaymentTrackingSerializer,
    KnowledgeArticleSerializer, ArabOpportunitySerializer, SupplierCatalogSerializer
)

def is_valid_uuid(val):
    if not val:
        return False
    try:
        uuid.UUID(str(val))
        return True
    except (ValueError, AttributeError, TypeError):
        return False

class RFQRequestViewSet(viewsets.ModelViewSet):
    queryset = RFQRequest.objects.all().order_by('-created_at')
    serializer_class = RFQRequestSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        buyer_id = self.request.query_params.get('buyer_id')
        if buyer_id:
            if is_valid_uuid(buyer_id):
                qs = qs.filter(buyer_id=buyer_id)
            else:
                qs = qs.none()
        limit = self.request.query_params.get('limit')
        if limit and limit.isdigit():
            qs = qs[:int(limit)]
        return qs

class RFQQuoteViewSet(viewsets.ModelViewSet):
    queryset = RFQQuote.objects.all().order_by('unit_price')
    serializer_class = RFQQuoteSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        rfq_id = self.request.query_params.get('rfq_id')
        if rfq_id:
            if is_valid_uuid(rfq_id):
                qs = qs.filter(rfq_id=rfq_id)
            else:
                qs = qs.none()
        supplier_id = self.request.query_params.get('supplier_id')
        if supplier_id:
            if is_valid_uuid(supplier_id):
                qs = qs.filter(supplier_id=supplier_id)
            else:
                qs = qs.none()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

class TradeOrderViewSet(viewsets.ModelViewSet):
    queryset = TradeOrder.objects.all().order_by('-created_at')
    serializer_class = TradeOrderSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        buyer_id = self.request.query_params.get('buyer_id')
        if buyer_id:
            if is_valid_uuid(buyer_id):
                qs = qs.filter(buyer_id=buyer_id)
            else:
                qs = qs.none()
        supplier_id = self.request.query_params.get('supplier_id')
        if supplier_id:
            if is_valid_uuid(supplier_id):
                qs = qs.filter(supplier_id=supplier_id)
            else:
                qs = qs.none()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        limit = self.request.query_params.get('limit')
        if limit and limit.isdigit():
            qs = qs[:int(limit)]
        return qs

class OrderMilestoneViewSet(viewsets.ModelViewSet):
    queryset = OrderMilestone.objects.all().order_by('sequence')
    serializer_class = OrderMilestoneSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        order_id = self.request.query_params.get('order_id')
        if order_id:
            if is_valid_uuid(order_id):
                qs = qs.filter(order_id=order_id)
            else:
                qs = qs.none()
        return qs

class OrderDocumentViewSet(viewsets.ModelViewSet):
    queryset = OrderDocument.objects.all().order_by('-uploaded_at')
    serializer_class = OrderDocumentSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        order_id = self.request.query_params.get('order_id')
        if order_id:
            if is_valid_uuid(order_id):
                qs = qs.filter(order_id=order_id)
            else:
                qs = qs.none()
        return qs

class PaymentTrackingViewSet(viewsets.ModelViewSet):
    queryset = PaymentTracking.objects.all()
    serializer_class = PaymentTrackingSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        order_id = self.request.query_params.get('order_id')
        if order_id:
            if is_valid_uuid(order_id):
                qs = qs.filter(order_id=order_id)
            else:
                qs = qs.none()
        return qs

class KnowledgeArticleViewSet(viewsets.ModelViewSet):
    queryset = KnowledgeArticle.objects.all().order_by('-created_at')
    serializer_class = KnowledgeArticleSerializer
    permission_classes = [AllowAny]

class ArabOpportunityViewSet(viewsets.ModelViewSet):
    queryset = ArabOpportunity.objects.all().order_by('deadline')
    serializer_class = ArabOpportunitySerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        limit = self.request.query_params.get('limit')
        if limit and limit.isdigit():
            qs = qs[:int(limit)]
        return qs

class SupplierCatalogViewSet(viewsets.ModelViewSet):
    queryset = SupplierCatalog.objects.all().order_by('-created_at')
    serializer_class = SupplierCatalogSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        supplier_id = self.request.query_params.get('supplier_id')
        if supplier_id:
            if is_valid_uuid(supplier_id):
                qs = qs.filter(supplier_id=supplier_id)
            else:
                qs = qs.none()
        return qs
