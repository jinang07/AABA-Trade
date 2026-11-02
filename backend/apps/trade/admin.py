from django.contrib import admin
from .models import (
    RFQRequest, RFQQuote, RFQUnlock, KnowledgeArticle, KnowledgeDocument,
    ArabOpportunity, OpportunityDocument, SupplierCatalog, ProductLike, Notification,
    LeadQualificationDesk, LeadQualificationMessage, SupplierReview
)




@admin.register(RFQRequest)
class RFQRequestAdmin(admin.ModelAdmin):
    list_display = ('product_title', 'buyer', 'quantity', 'unit', 'incoterm', 'delivery_timeline', 'status', 'created_at')
    list_filter = ('status', 'incoterm', 'industry_category')
    search_fields = ('product_title', 'hs_code', 'delivery_timeline', 'destination_port')
    readonly_fields = ('id', 'created_at')
    ordering = ('-created_at',)


@admin.register(RFQQuote)
class RFQQuoteAdmin(admin.ModelAdmin):
    list_display = ('rfq', 'supplier', 'unit_price', 'currency', 'price_incoterm', 'status', 'created_at')
    list_filter = ('status', 'currency', 'price_incoterm')
    search_fields = ('rfq__product_title', 'supplier__company_name')
    readonly_fields = ('id', 'created_at')
    ordering = ('-created_at',)


@admin.register(RFQUnlock)
class RFQUnlockAdmin(admin.ModelAdmin):
    list_display = ('rfq', 'supplier', 'created_at')
    search_fields = ('rfq__product_title', 'supplier__company_name')
    readonly_fields = ('id', 'created_at')
    ordering = ('-created_at',)



class KnowledgeDocumentInline(admin.TabularInline):
    model = KnowledgeDocument
    extra = 1
    fields = ('title', 'file', 'external_url', 'file_size_display')
    verbose_name = "Attached Compliance Document"
    verbose_name_plural = "Attached Documents (Multiple Handbooks, Circulars, Checklists)"


@admin.register(KnowledgeArticle)
class KnowledgeArticleAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'region', 'pdf_name', 'created_at')
    list_filter = ('category', 'region')
    search_fields = ('title', 'summary', 'body', 'key_takeaways')
    readonly_fields = ('id', 'created_at')
    inlines = [KnowledgeDocumentInline]
    fieldsets = (
        ('Article Metadata', {
            'fields': ('title', 'category', 'region')
        }),
        ('Guide Content', {
            'fields': ('summary', 'body', 'key_takeaways')
        }),
        ('Downloadable PDF & Official Links', {
            'fields': ('pdf_file', 'pdf_name', 'pdf_url', 'source_url'),
            'description': 'Upload a guide PDF from your computer OR paste an external URL. You can also attach multiple files in the section below.'
        }),
        ('System Info', {
            'fields': ('id', 'created_at'),
            'classes': ('collapse',)
        }),
    )


class OpportunityDocumentInline(admin.TabularInline):
    model = OpportunityDocument
    extra = 1
    fields = ('title', 'file', 'external_url', 'file_size_display')
    verbose_name = "Attached Tender Document"
    verbose_name_plural = "Attached Tender Documents (Multiple PDFs, BOQ, Specs, Bid Forms)"


@admin.register(ArabOpportunity)
class ArabOpportunityAdmin(admin.ModelAdmin):
    list_display = ('title', 'buyer_entity', 'country', 'sector', 'value_usd', 'deadline', 'status', 'created_at')
    list_filter = ('status', 'country', 'sector')
    search_fields = ('title', 'buyer_entity', 'country', 'description', 'requirements')
    readonly_fields = ('id', 'created_at')
    ordering = ('deadline', '-created_at')
    inlines = [OpportunityDocumentInline]
    fieldsets = (
        ('Opportunity Overview', {
            'fields': ('title', 'status', 'country', 'sector', 'buyer_entity', 'value_usd', 'deadline')
        }),
        ('Detailed Scope & Requirements', {
            'fields': ('description', 'requirements'),
            'description': 'Full project details, scope of supply, quality specifications, and exporter eligibility requirements.'
        }),
        ('Tender Dossier & Attached Documents', {
            'fields': ('pdf_file', 'pdf_name', 'pdf_url', 'source_url', 'submission_portal', 'contact_email'),
            'description': 'Upload tender PDF from your computer OR paste an external URL. You can also attach multiple documents in the section below.'
        }),
        ('System Info', {
            'fields': ('id', 'created_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(SupplierCatalog)
class SupplierCatalogAdmin(admin.ModelAdmin):
    list_display = ('product_name', 'supplier', 'category', 'moq', 'indicative_price', 'currency')
    list_filter = ('category', 'currency')
    search_fields = ('product_name', 'supplier__company_name', 'hs_code')
    readonly_fields = ('id', 'created_at')


@admin.register(ProductLike)
class ProductLikeAdmin(admin.ModelAdmin):
    list_display = ('product', 'buyer', 'created_at')
    search_fields = ('product__product_name', 'buyer__company_name')
    readonly_fields = ('id', 'created_at')


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('title', 'recipient', 'sender', 'notification_type', 'is_read', 'created_at')
    list_filter = ('notification_type', 'is_read')
    search_fields = ('title', 'message', 'recipient__company_name', 'sender__company_name')
    readonly_fields = ('id', 'created_at')


class LeadQualificationMessageInline(admin.TabularInline):
    model = LeadQualificationMessage
    extra = 0
    readonly_fields = ('id', 'sender_role', 'message_type', 'content', 'is_shielded', 'created_at')


@admin.register(LeadQualificationDesk)
class LeadQualificationDeskAdmin(admin.ModelAdmin):
    list_display = ('rfq', 'buyer', 'supplier', 'status', 'agreed_price', 'agreed_currency', 'agreed_timeline_days', 'updated_at')
    list_filter = ('status', 'agreed_incoterm')
    search_fields = ('rfq__product_title', 'buyer__company_name', 'supplier__company_name')
    readonly_fields = ('id', 'created_at', 'updated_at')
    inlines = [LeadQualificationMessageInline]


@admin.register(LeadQualificationMessage)
class LeadQualificationMessageAdmin(admin.ModelAdmin):
    list_display = ('desk', 'sender', 'sender_role', 'message_type', 'is_shielded', 'created_at')
    list_filter = ('message_type', 'sender_role', 'is_shielded')
    search_fields = ('content', 'desk__rfq__product_title')
    readonly_fields = ('id', 'created_at')


@admin.register(SupplierReview)
class SupplierReviewAdmin(admin.ModelAdmin):
    list_display = ('supplier', 'buyer', 'rating', 'review_title', 'created_at')
    list_filter = ('rating',)
    search_fields = ('supplier__company_name', 'buyer__company_name', 'review_title', 'review_text')
    readonly_fields = ('id', 'created_at')

