import datetime
from django.utils import timezone
from rest_framework import serializers
from apps.accounts.serializers import ProfileSerializer
from apps.accounts.models import Profile
import os
from .models import (
    RFQRequest, RFQQuote, RFQUnlock, KnowledgeArticle, KnowledgeDocument,
    ArabOpportunity, OpportunityDocument, SupplierCatalog, ProductLike, Notification,
    LeadQualificationDesk, LeadQualificationMessage, SupplierReview
)

class RFQRequestSerializer(serializers.ModelSerializer):

    buyer = ProfileSerializer(read_only=True)
    buyer_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='buyer', required=False
    )
    buyer_id_str = serializers.CharField(source='buyer.id', read_only=True)
    is_unlocked = serializers.SerializerMethodField()
    closed_deal_info = serializers.SerializerMethodField()
    removal_countdown = serializers.SerializerMethodField()
    is_fulfilled = serializers.SerializerMethodField()
    quotes_count = serializers.SerializerMethodField()
    suppliers_quoted_count = serializers.SerializerMethodField()
    destination_country = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = RFQRequest
        fields = [
            'id', 'buyer', 'buyer_id', 'buyer_id_str', 'product_title',
            'product_description', 'industry_category', 'hs_code', 'quantity',
            'unit', 'target_price', 'currency', 'incoterm', 'delivery_timeline',
            'destination_country',
            'destination_port', 'decision_deadline', 'quality_specs', 'status',
            'fulfilled_at', 'closed_deal_quote', 'closed_deal_info',
            'removal_countdown', 'is_fulfilled', 'is_unlocked',
            'quotes_count', 'suppliers_quoted_count', 'created_at'
        ]

    def create(self, validated_data):
        dest_country = validated_data.pop('destination_country', None)
        if not validated_data.get('delivery_timeline') and dest_country:
            validated_data['delivery_timeline'] = dest_country
        return super().create(validated_data)

    def update(self, instance, validated_data):
        dest_country = validated_data.pop('destination_country', None)
        if not validated_data.get('delivery_timeline') and dest_country:
            validated_data['delivery_timeline'] = dest_country
        return super().update(instance, validated_data)

    def get_quotes_count(self, obj):
        try:
            return obj.quotes.count()
        except Exception:
            return 0

    def get_suppliers_quoted_count(self, obj):
        try:
            return obj.quotes.values('supplier_id').distinct().count()
        except Exception:
            return 0

    def get_is_fulfilled(self, obj):
        return obj.status in ['fulfilled', 'fulfillment']

    def get_closed_deal_info(self, obj):
        quote = obj.closed_deal_quote
        if not quote and obj.status in ['fulfilled', 'fulfillment']:
            quote = obj.quotes.filter(status='accepted').first()
        if not quote:
            return None
        total_val = round(float(quote.unit_price) * float(obj.quantity), 2) if (quote.unit_price is not None and obj.quantity) else quote.total_value
        return {
            'id': str(quote.id),
            'unit_price': quote.unit_price,
            'total_value': total_val,
            'currency': quote.currency,
            'price_incoterm': quote.price_incoterm,
            'port_of_loading': quote.port_of_loading,
            'production_days': quote.production_days,
            'sample_offer': quote.sample_offer,
            'notes': quote.notes,
            'created_at': quote.created_at,
            'supplier_company_name': quote.supplier.company_name if quote.supplier else '',
            'supplier_id': str(quote.supplier.id) if quote.supplier else '',
            'supplier_phone': quote.supplier.phone if quote.supplier else '',
            'supplier_whatsapp': quote.supplier.whatsapp if quote.supplier else '',
            'supplier_email': quote.supplier.email if quote.supplier else '',
            'supplier_contact_name': quote.supplier.contact_name if quote.supplier else '',
            'supplier_city': quote.supplier.city if quote.supplier else '',
            'supplier_country': quote.supplier.country if quote.supplier else '',
        }

    def get_removal_countdown(self, obj):
        if obj.status not in ['fulfilled', 'fulfillment']:
            return None
        fulfilled_time = obj.fulfilled_at or obj.created_at
        if not fulfilled_time:
            return None
        expiry_time = fulfilled_time + datetime.timedelta(days=2)
        now = timezone.now()
        diff = expiry_time - now
        total_seconds = int(diff.total_seconds())
        if total_seconds <= 0:
            return {
                'hours_left': 0,
                'minutes_left': 0,
                'total_seconds': 0,
                'formatted': 'Expiring soon',
                'is_expired': True
            }
        hours = total_seconds // 3600
        minutes = (total_seconds % 3600) // 60
        days = hours // 24
        rem_hours = hours % 24
        if days > 0:
            formatted = f"{days}d {rem_hours}h remaining"
        elif hours > 0:
            formatted = f"{hours}h {minutes}m remaining"
        else:
            formatted = f"{minutes}m remaining"
        return {
            'hours_left': hours,
            'minutes_left': minutes,
            'total_seconds': total_seconds,
            'formatted': formatted,
            'is_expired': False
        }

    def get_is_unlocked(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return False
        if user_profile.role != 'supplier':
            return True
        if user_profile.is_subscribed:
            return True
        return obj.unlocks.filter(supplier=user_profile).exists()

class RFQQuoteSerializer(serializers.ModelSerializer):
    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='supplier', required=False
    )
    supplier_id_str = serializers.CharField(source='supplier.id', read_only=True)
    rfq_id = serializers.PrimaryKeyRelatedField(
        queryset=RFQRequest.objects.all(), source='rfq', required=False
    )
    rfq_id_str = serializers.CharField(source='rfq.id', read_only=True)
    rfq_product_title = serializers.CharField(source='rfq.product_title', read_only=True)
    rfq_quantity = serializers.FloatField(source='rfq.quantity', read_only=True)
    rfq_unit = serializers.CharField(source='rfq.unit', read_only=True)
    rfq_incoterm = serializers.CharField(source='rfq.incoterm', read_only=True)
    rfq_status = serializers.CharField(source='rfq.status', read_only=True)
    buyer_company_name = serializers.CharField(source='rfq.buyer.company_name', read_only=True)
    buyer_country = serializers.CharField(source='rfq.buyer.country', read_only=True)
    buyer_id = serializers.CharField(source='rfq.buyer.id', read_only=True)
    total_value = serializers.SerializerMethodField()
    active_negotiation = serializers.SerializerMethodField()

    def get_total_value(self, obj):
        if obj.unit_price is not None and obj.rfq and obj.rfq.quantity:
            return round(float(obj.unit_price) * float(obj.rfq.quantity), 2)
        return obj.total_value

    def get_active_negotiation(self, obj):
        desk = obj.lead_desks.order_by('-updated_at').first()
        if not desk and obj.rfq_id and obj.supplier_id:
            desk = LeadQualificationDesk.objects.filter(rfq_id=obj.rfq_id, supplier_id=obj.supplier_id).order_by('-updated_at').first()
        if not desk:
            return None
        return {
            'id': str(desk.id),
            'status': desk.status,
            'counter_status': desk.counter_status,
            'last_counter_by': desk.last_counter_by,
            'last_counter_type': desk.last_counter_type,
            'last_counter_summary': desk.last_counter_summary,
            'last_counter_price': desk.last_counter_price,
            'last_counter_currency': desk.last_counter_currency,
            'agreed_price': desk.agreed_price,
            'agreed_currency': desk.agreed_currency,
            'is_negotiating': (desk.status == 'under_negotiation' or desk.counter_status == 'pending'),
            'is_agreed': (desk.status == 'terms_agreed' or desk.counter_status == 'accepted'),
        }

    class Meta:
        model = RFQQuote
        fields = [
            'id', 'rfq_id', 'rfq_id_str', 'supplier', 'supplier_id',
            'supplier_id_str', 'unit_price', 'total_value', 'currency',
            'price_incoterm', 'port_of_loading', 'production_days',
            'sample_offer', 'notes', 'status', 'created_at',
            'rfq_product_title', 'rfq_quantity', 'rfq_unit', 'rfq_incoterm',
            'rfq_status', 'buyer_company_name', 'buyer_country', 'buyer_id',
            'active_negotiation'
        ]

class RFQUnlockSerializer(serializers.ModelSerializer):
    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='supplier', required=False
    )
    supplier_id_str = serializers.CharField(source='supplier.id', read_only=True)
    rfq_id = serializers.PrimaryKeyRelatedField(
        queryset=RFQRequest.objects.all(), source='rfq', required=False
    )
    rfq_id_str = serializers.CharField(source='rfq.id', read_only=True)

    class Meta:
        model = RFQUnlock
        fields = ['id', 'rfq', 'rfq_id', 'rfq_id_str', 'supplier', 'supplier_id', 'supplier_id_str', 'created_at']

class KnowledgeDocumentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()

    class Meta:
        model = KnowledgeDocument
        fields = ['id', 'title', 'file_url', 'file_name', 'file_size_display', 'created_at']

    def get_file_url(self, obj):
        if obj.file:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.file.url)
            return obj.file.url
        return obj.external_url or ''

    def get_file_name(self, obj):
        if obj.file:
            return os.path.basename(obj.file.name)
        return obj.title

def _has_pro_or_privileged_access(request):
    if not request or not hasattr(request, 'user') or not request.user.is_authenticated:
        return False
    if request.user.is_staff or request.user.is_superuser:
        return True
    profile = getattr(request.user, 'profile', None)
    if not profile:
        return False
    if profile.role != 'supplier':
        return True
    return bool(profile.is_subscribed)


class KnowledgeArticleSerializer(serializers.ModelSerializer):
    documents = serializers.SerializerMethodField()
    pdf_url = serializers.SerializerMethodField()

    class Meta:
        model = KnowledgeArticle
        fields = [
            'id', 'title', 'category', 'region', 'summary', 'body',
            'pdf_file', 'pdf_url', 'pdf_name', 'source_url', 'key_takeaways', 'created_at',
            'documents'
        ]

    def _is_unlocked_for_user(self, obj):
        if _has_pro_or_privileged_access(self.context.get('request')):
            return True
        if not hasattr(self, '_first_article_id'):
            first = KnowledgeArticle.objects.order_by('-created_at').values_list('id', flat=True).first()
            self._first_article_id = str(first) if first else None
        return str(obj.id) == self._first_article_id

    def get_pdf_url(self, obj):
        if not self._is_unlocked_for_user(obj):
            return ''
        if obj.pdf_file:
            return obj.pdf_file.url
        return obj.pdf_url or ''

    def get_documents(self, obj):
        is_unlocked = self._is_unlocked_for_user(obj)
        docs_qs = obj.documents.all()
        results = []
        for doc in docs_qs:
            file_url = (doc.external_url or '') if is_unlocked else ''
            file_name = doc.title
            if doc.file:
                file_url = doc.file.url if is_unlocked else ''
                file_name = os.path.basename(doc.file.name)
            results.append({
                'id': str(doc.id),
                'title': doc.title,
                'file_url': file_url,
                'file_name': file_name,
                'file_size': doc.file_size_display or '',
                'is_external': not bool(doc.file),
            })
        if not results:
            raw_url = obj.pdf_file.url if obj.pdf_file else (obj.pdf_url or '')
            if raw_url:
                results.append({
                    'id': f'main-{obj.id}',
                    'title': obj.pdf_name or f'{obj.title[:35]} - Compliance Handbook',
                    'file_url': raw_url if is_unlocked else '',
                    'file_name': obj.pdf_name or 'Compliance-Handbook.pdf',
                    'file_size': '',
                    'is_external': not bool(obj.pdf_file),
                })
        return results

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not self._is_unlocked_for_user(instance):
            data['pdf_file'] = None
            data['body'] = ''
            if data.get('source_url'):
                data['source_url'] = '[Locked — Pro Members Only]'
        return data

class OpportunityDocumentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()

    class Meta:
        model = OpportunityDocument
        fields = ['id', 'title', 'file_url', 'file_name', 'file_size_display', 'created_at']

    def get_file_url(self, obj):
        if obj.file:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.file.url)
            return obj.file.url
        return obj.external_url or ''

    def get_file_name(self, obj):
        if obj.file:
            return os.path.basename(obj.file.name)
        return obj.title

class ArabOpportunitySerializer(serializers.ModelSerializer):
    documents = serializers.SerializerMethodField()
    pdf_url = serializers.SerializerMethodField()

    class Meta:
        model = ArabOpportunity
        fields = [
            'id', 'title', 'country', 'sector', 'buyer_entity', 'value_usd',
            'deadline', 'source_url', 'pdf_file', 'pdf_url', 'pdf_name', 'description',
            'requirements', 'submission_portal', 'contact_email', 'status', 'created_at',
            'documents'
        ]

    def _is_pro(self):
        return _has_pro_or_privileged_access(self.context.get('request'))

    def _is_sample_preview(self, obj):
        if not hasattr(self, '_first_opp_id'):
            first = ArabOpportunity.objects.order_by('deadline').values_list('id', flat=True).first()
            self._first_opp_id = str(first) if first else None
        return str(obj.id) == self._first_opp_id

    def get_pdf_url(self, obj):
        if not self._is_pro():
            return ''
        if obj.pdf_file:
            return obj.pdf_file.url
        return obj.pdf_url or ''

    def get_documents(self, obj):
        is_pro = self._is_pro()
        docs_qs = obj.documents.all()
        results = []
        for doc in docs_qs:
            file_url = (doc.external_url or '') if is_pro else ''
            file_name = doc.title
            if doc.file:
                file_url = doc.file.url if is_pro else ''
                file_name = os.path.basename(doc.file.name)
            results.append({
                'id': str(doc.id),
                'title': doc.title,
                'file_url': file_url,
                'file_name': file_name,
                'file_size': doc.file_size_display or '',
                'is_external': not bool(doc.file),
            })
        if not results:
            raw_url = obj.pdf_file.url if obj.pdf_file else (obj.pdf_url or '')
            if raw_url:
                results.append({
                    'id': f'main-{obj.id}',
                    'title': obj.pdf_name or f'{obj.title[:35]} - Tender Dossier',
                    'file_url': raw_url if is_pro else '',
                    'file_name': obj.pdf_name or 'Tender-Dossier.pdf',
                    'file_size': '',
                    'is_external': not bool(obj.pdf_file),
                })
        return results

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not self._is_pro():
            data['pdf_file'] = None
            data['contact_email'] = ''
            data['buyer_entity'] = '[Locked — Pro Members Only]'
            if data.get('source_url'):
                data['source_url'] = '[Locked — Pro Members Only]'
            if data.get('submission_portal'):
                data['submission_portal'] = '[Locked — Pro Members Only]'
            if not self._is_sample_preview(instance):
                desc = instance.description or ''
                data['description'] = (desc[:80] + '… [Scope & documents reserved for Pro members]') if desc else ''
                if instance.requirements:
                    data['requirements'] = '[Technical specifications & compliance standards reserved for Pro members]'
        return data

class SupplierCatalogSerializer(serializers.ModelSerializer):
    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='supplier', required=False
    )
    supplier_id_str = serializers.CharField(source='supplier.id', read_only=True)
    likes_count = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()

    class Meta:
        model = SupplierCatalog
        fields = [
            'id', 'supplier', 'supplier_id', 'supplier_id_str', 'product_name',
            'category', 'hs_code', 'moq', 'indicative_price', 'unit', 'currency',
            'images', 'description', 'likes_count', 'is_liked', 'created_at'
        ]

    def get_likes_count(self, obj):
        return obj.likes.count()

    def get_is_liked(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return False
        return obj.likes.filter(buyer=user_profile).exists()


class ProductLikeSerializer(serializers.ModelSerializer):
    buyer = ProfileSerializer(read_only=True)
    buyer_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='buyer', required=False
    )
    product_id = serializers.PrimaryKeyRelatedField(
        queryset=SupplierCatalog.objects.all(), source='product'
    )

    class Meta:
        model = ProductLike
        fields = ['id', 'buyer', 'buyer_id', 'product_id', 'created_at']


class NotificationSerializer(serializers.ModelSerializer):
    recipient = ProfileSerializer(read_only=True)
    recipient_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='recipient', required=False
    )
    sender = ProfileSerializer(read_only=True)
    sender_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='sender', required=False, allow_null=True
    )

    class Meta:
        model = Notification
        fields = [
            'id', 'recipient', 'recipient_id', 'sender', 'sender_id',
            'notification_type', 'title', 'message', 'link', 'is_read', 'created_at'
        ]


class LeadQualificationMessageSerializer(serializers.ModelSerializer):
    sender = ProfileSerializer(read_only=True)
    sender_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='sender', required=False, allow_null=True
    )
    sender_id_str = serializers.CharField(source='sender.id', read_only=True)

    class Meta:
        model = LeadQualificationMessage
        fields = [
            'id', 'desk', 'sender', 'sender_id', 'sender_id_str',
            'sender_role', 'message_type', 'content', 'data_payload',
            'is_shielded', 'created_at'
        ]


class LeadQualificationDeskSerializer(serializers.ModelSerializer):
    buyer = ProfileSerializer(read_only=True)
    buyer_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='buyer', required=False
    )
    buyer_id_str = serializers.CharField(source='buyer.id', read_only=True)

    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='supplier', required=False
    )
    supplier_id_str = serializers.CharField(source='supplier.id', read_only=True)

    rfq_product_title = serializers.CharField(source='rfq.product_title', read_only=True)
    rfq_quantity = serializers.FloatField(source='rfq.quantity', read_only=True)
    rfq_unit = serializers.CharField(source='rfq.unit', read_only=True)
    rfq_incoterm = serializers.CharField(source='rfq.incoterm', read_only=True)
    rfq_target_price = serializers.FloatField(source='rfq.target_price', read_only=True)
    rfq_currency = serializers.CharField(source='rfq.currency', read_only=True)
    rfq_delivery_timeline = serializers.CharField(source='rfq.delivery_timeline', read_only=True)

    quote_unit_price = serializers.FloatField(source='quote.unit_price', read_only=True)
    quote_currency = serializers.CharField(source='quote.currency', read_only=True)
    quote_production_days = serializers.IntegerField(source='quote.production_days', read_only=True)
    quote_price_incoterm = serializers.CharField(source='quote.price_incoterm', read_only=True)

    messages = LeadQualificationMessageSerializer(many=True, read_only=True)

    class Meta:
        model = LeadQualificationDesk
        fields = [
            'id', 'rfq', 'quote', 'buyer', 'buyer_id', 'buyer_id_str',
            'supplier', 'supplier_id', 'supplier_id_str', 'status',
            'agreed_price', 'agreed_currency', 'agreed_incoterm',
            'agreed_timeline_days', 'agreed_sample_terms', 'agreed_payment_terms',
            'agreed_compliance',
            'last_counter_type', 'last_counter_by', 'last_counter_summary',
            'last_counter_price', 'last_counter_currency', 'last_counter_incoterm',
            'last_counter_timeline_days', 'last_counter_sample_terms',
            'last_counter_payment_terms', 'last_counter_compliance',
            'counter_status',
            'rfq_product_title', 'rfq_quantity', 'rfq_unit', 'rfq_incoterm',
            'rfq_target_price', 'rfq_currency', 'rfq_delivery_timeline',
            'quote_unit_price', 'quote_currency', 'quote_production_days',
            'quote_price_incoterm', 'messages', 'created_at', 'updated_at'
        ]


class SupplierReviewSerializer(serializers.ModelSerializer):
    buyer = ProfileSerializer(read_only=True)
    buyer_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='buyer', required=False
    )
    supplier = ProfileSerializer(read_only=True)
    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Profile.objects.all(), source='supplier', required=False
    )

    class Meta:
        model = SupplierReview
        fields = [
            'id', 'supplier', 'supplier_id', 'buyer', 'buyer_id',
            'rfq', 'desk', 'rating', 'review_title', 'review_text', 'created_at'
        ]

