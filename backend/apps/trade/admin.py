from django.contrib import admin
from .models import (
    RFQRequest, RFQQuote, TradeOrder, OrderMilestone,
    OrderDocument, PaymentTracking, KnowledgeArticle,
    ArabOpportunity, SupplierCatalog,
)


@admin.register(RFQRequest)
class RFQRequestAdmin(admin.ModelAdmin):
    list_display = ('product_title', 'buyer', 'quantity', 'unit', 'incoterm', 'destination_country', 'status', 'created_at')
    list_filter = ('status', 'incoterm', 'destination_country')
    search_fields = ('product_title', 'hs_code', 'destination_country')
    readonly_fields = ('id', 'created_at')
    ordering = ('-created_at',)


@admin.register(RFQQuote)
class RFQQuoteAdmin(admin.ModelAdmin):
    list_display = ('rfq', 'supplier', 'unit_price', 'currency', 'price_incoterm', 'status', 'created_at')
    list_filter = ('status', 'currency', 'price_incoterm')
    search_fields = ('rfq__product_title', 'supplier__company_name')
    readonly_fields = ('id', 'created_at')
    ordering = ('-created_at',)


@admin.register(TradeOrder)
class TradeOrderAdmin(admin.ModelAdmin):
    list_display = ('order_number', 'product_title', 'buyer', 'supplier', 'total_value', 'currency', 'status', 'created_at')
    list_filter = ('status', 'currency')
    search_fields = ('order_number', 'product_title', 'buyer__company_name', 'supplier__company_name')
    readonly_fields = ('id', 'created_at')
    ordering = ('-created_at',)


@admin.register(OrderMilestone)
class OrderMilestoneAdmin(admin.ModelAdmin):
    list_display = ('order', 'sequence', 'title', 'completed', 'completed_at')
    list_filter = ('completed',)
    search_fields = ('order__order_number', 'title')


@admin.register(OrderDocument)
class OrderDocumentAdmin(admin.ModelAdmin):
    list_display = ('order', 'doc_type', 'file_name', 'uploaded_by', 'uploaded_at')
    list_filter = ('doc_type',)
    search_fields = ('order__order_number', 'file_name')
    readonly_fields = ('id', 'uploaded_at')


@admin.register(PaymentTracking)
class PaymentTrackingAdmin(admin.ModelAdmin):
    list_display = ('order', 'status', 'amount', 'currency', 'swift_reference', 'remittance_date')
    list_filter = ('status', 'currency')
    search_fields = ('order__order_number', 'swift_reference', 'ebrc_number')
    readonly_fields = ('id',)


@admin.register(KnowledgeArticle)
class KnowledgeArticleAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'region', 'created_at')
    list_filter = ('category', 'region')
    search_fields = ('title', 'summary', 'body')
    readonly_fields = ('id', 'created_at')


@admin.register(ArabOpportunity)
class ArabOpportunityAdmin(admin.ModelAdmin):
    list_display = ('title', 'buyer_entity', 'country', 'sector', 'value_usd', 'deadline', 'created_at')
    list_filter = ('country', 'sector')
    search_fields = ('title', 'buyer_entity', 'country')
    readonly_fields = ('id', 'created_at')


@admin.register(SupplierCatalog)
class SupplierCatalogAdmin(admin.ModelAdmin):
    list_display = ('product_name', 'supplier', 'category', 'moq', 'indicative_price', 'currency')
    list_filter = ('category', 'currency')
    search_fields = ('product_name', 'supplier__company_name', 'hs_code')
    readonly_fields = ('id', 'created_at')
