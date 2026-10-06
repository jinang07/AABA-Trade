from rest_framework import serializers
from apps.accounts.serializers import ProfileSerializer
from apps.accounts.models import Profile
from .models import (
    RFQRequest, RFQQuote, TradeOrder, OrderMilestone,
    OrderDocument, PaymentTracking, KnowledgeArticle,
    ArabOpportunity, SupplierCatalog
)

class RFQRequestSerializer(serializers.ModelSerializer):
    buyer = ProfileSerializer(read_only=True)
    buyer_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='buyer', write_only=True, required=False
    )
    buyer_id_str = serializers.CharField(source='buyer.id', read_only=True)

    class Meta:
        model = RFQRequest
        fields = [
            'id', 'buyer', 'buyer_id', 'buyer_id_str', 'product_title',
            'product_description', 'industry_category', 'hs_code', 'quantity',
            'unit', 'target_price', 'currency', 'incoterm', 'destination_country',
            'destination_port', 'decision_deadline', 'quality_specs', 'status',
            'created_at'
        ]

class RFQQuoteSerializer(serializers.ModelSerializer):
    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='supplier', write_only=True, required=False
    )
    supplier_id_str = serializers.CharField(source='supplier.id', read_only=True)
    rfq_id = serializers.PrimaryKeyRelatedField(
        queryset=RFQRequest.objects.all(), source='rfq', write_only=True, required=False
    )
    rfq_id_str = serializers.CharField(source='rfq.id', read_only=True)

    class Meta:
        model = RFQQuote
        fields = [
            'id', 'rfq', 'rfq_id', 'rfq_id_str', 'supplier', 'supplier_id',
            'supplier_id_str', 'unit_price', 'total_value', 'currency',
            'price_incoterm', 'port_of_loading', 'production_days',
            'sample_offer', 'notes', 'status', 'created_at'
        ]

class OrderMilestoneSerializer(serializers.ModelSerializer):
    order_id = serializers.PrimaryKeyRelatedField(
        queryset=TradeOrder.objects.all(), source='order', write_only=True, required=False
    )
    order_id_str = serializers.CharField(source='order.id', read_only=True)

    class Meta:
        model = OrderMilestone
        fields = ['id', 'order', 'order_id', 'order_id_str', 'sequence', 'title', 'completed', 'completed_at', 'note']

class OrderDocumentSerializer(serializers.ModelSerializer):
    order_id = serializers.PrimaryKeyRelatedField(
        queryset=TradeOrder.objects.all(), source='order', write_only=True, required=False
    )
    order_id_str = serializers.CharField(source='order.id', read_only=True)
    uploaded_by = ProfileSerializer(read_only=True)
    uploaded_by_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='uploaded_by', write_only=True, required=False, allow_null=True
    )

    class Meta:
        model = OrderDocument
        fields = ['id', 'order', 'order_id', 'order_id_str', 'doc_type', 'file_name', 'file_url', 'uploaded_by', 'uploaded_by_id', 'uploaded_at']

class PaymentTrackingSerializer(serializers.ModelSerializer):
    order_id = serializers.CharField(source='order.id', read_only=True)

    class Meta:
        model = PaymentTracking
        fields = ['id', 'order_id', 'status', 'currency', 'amount', 'swift_reference', 'remittance_date', 'ebrc_number', 'ebrc_filing_date', 'bank_name']

class TradeOrderSerializer(serializers.ModelSerializer):
    buyer = ProfileSerializer(read_only=True)
    buyer_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='buyer', write_only=True, required=False
    )
    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='supplier', write_only=True, required=False
    )
    rfq_id = serializers.PrimaryKeyRelatedField(
        queryset=RFQRequest.objects.all(), source='rfq', write_only=True, required=False, allow_null=True
    )
    quote_id = serializers.PrimaryKeyRelatedField(
        queryset=RFQQuote.objects.all(), source='quote', write_only=True, required=False, allow_null=True
    )
    milestones = OrderMilestoneSerializer(many=True, read_only=True)
    documents = OrderDocumentSerializer(many=True, read_only=True)
    payment = PaymentTrackingSerializer(read_only=True)

    class Meta:
        model = TradeOrder
        fields = [
            'id', 'order_number', 'rfq_id', 'quote_id', 'buyer', 'buyer_id',
            'supplier', 'supplier_id', 'product_title', 'total_value', 'currency',
            'port_of_loading', 'destination_port', 'status', 'container_number',
            'vessel_tracking_url', 'created_at', 'milestones', 'documents', 'payment'
        ]

class KnowledgeArticleSerializer(serializers.ModelSerializer):
    class Meta:
        model = KnowledgeArticle
        fields = ['id', 'title', 'category', 'region', 'summary', 'body', 'created_at']

class ArabOpportunitySerializer(serializers.ModelSerializer):
    class Meta:
        model = ArabOpportunity
        fields = ['id', 'title', 'country', 'sector', 'buyer_entity', 'value_usd', 'deadline', 'source_url', 'description', 'created_at']

class SupplierCatalogSerializer(serializers.ModelSerializer):
    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(queryset=Profile.objects.all(), source='supplier', write_only=True)

    class Meta:
        model = SupplierCatalog
        fields = ['id', 'supplier', 'supplier_id', 'product_name', 'category', 'hs_code', 'moq', 'indicative_price', 'unit', 'currency', 'description', 'created_at']
