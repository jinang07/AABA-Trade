import uuid
from django.db import models
from apps.accounts.models import Profile

class RFQRequest(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    buyer = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='rfqs')
    product_title = models.CharField(max_length=255)
    product_description = models.TextField(blank=True, null=True)
    industry_category = models.CharField(max_length=100, blank=True, null=True)
    hs_code = models.CharField(max_length=50, blank=True, null=True)
    quantity = models.FloatField(default=1.0)
    unit = models.CharField(max_length=50, default='Metric Tons')
    target_price = models.FloatField(null=True, blank=True)
    currency = models.CharField(max_length=10, default='USD')
    incoterm = models.CharField(max_length=20, default='FOB')
    delivery_timeline = models.CharField(max_length=100, blank=True, null=True)
    destination_port = models.CharField(max_length=100, blank=True, null=True)
    decision_deadline = models.CharField(max_length=100, default='')
    quality_specs = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=30, default='open')
    fulfilled_at = models.DateTimeField(null=True, blank=True)
    closed_deal_quote = models.ForeignKey('RFQQuote', null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.product_title} ({self.status})"

class RFQQuote(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfq = models.ForeignKey(RFQRequest, on_delete=models.CASCADE, related_name='quotes')
    supplier = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='quotes')
    unit_price = models.FloatField(default=0.0)
    total_value = models.FloatField(null=True, blank=True)
    currency = models.CharField(max_length=10, default='USD')
    price_incoterm = models.CharField(max_length=20, default='FOB')
    port_of_loading = models.CharField(max_length=100, blank=True, null=True)
    production_days = models.IntegerField(default=21, null=True, blank=True)
    sample_offer = models.CharField(max_length=255, default='Free sample, buyer pays courier')
    notes = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=30, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if self.unit_price is not None and self.rfq_id:
            try:
                rfq_obj = self.rfq
                if rfq_obj and rfq_obj.quantity:
                    self.total_value = round(float(self.unit_price) * float(rfq_obj.quantity), 2)
            except Exception:
                pass
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Quote for {self.rfq.product_title} by {self.supplier.company_name}"


class RFQUnlock(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfq = models.ForeignKey(RFQRequest, on_delete=models.CASCADE, related_name='unlocks')
    supplier = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='unlocked_rfqs')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('rfq', 'supplier')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.supplier.company_name} unlocked {self.rfq.product_title}"


class KnowledgeArticle(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=255)
    category = models.CharField(max_length=100)
    region = models.CharField(max_length=100, blank=True, null=True)
    summary = models.TextField(blank=True, null=True)
    body = models.TextField(blank=True, null=True)
    pdf_file = models.FileField(upload_to='knowledge_dossiers/', blank=True, null=True, help_text="Upload guidelines/handbook PDF directly from your computer")
    pdf_url = models.CharField(max_length=500, blank=True, null=True, help_text="Or paste link/URL to downloadable PDF handbook / checklist")
    pdf_name = models.CharField(max_length=255, blank=True, null=True, help_text="Display title for PDF file")
    source_url = models.CharField(max_length=500, blank=True, null=True, help_text="Official authority portal / circular reference URL")
    key_takeaways = models.TextField(blank=True, null=True, help_text="Bullet points or actionable compliance checklist")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

class KnowledgeDocument(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(KnowledgeArticle, on_delete=models.CASCADE, related_name='documents')
    title = models.CharField(max_length=255, help_text="e.g. Official Guidelines Handbook, Customs Checklist")
    file = models.FileField(upload_to='knowledge_documents/', blank=True, null=True, help_text="Upload document directly from computer")
    external_url = models.CharField(max_length=500, blank=True, null=True, help_text="Or paste external PDF URL (Google Drive, official circular, etc.)")
    file_size_display = models.CharField(max_length=50, blank=True, default='', help_text="Optional label e.g. 850 KB, 12 Pages")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.title} - {self.article.title}"

class ArabOpportunity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=255)
    country = models.CharField(max_length=100, blank=True, null=True)
    sector = models.CharField(max_length=100, blank=True, null=True)
    buyer_entity = models.CharField(max_length=255, blank=True, null=True)
    value_usd = models.FloatField(null=True, blank=True)
    deadline = models.CharField(max_length=100, blank=True, null=True)
    source_url = models.CharField(max_length=500, blank=True, null=True, help_text="Official tender portal or RFP link")
    pdf_file = models.FileField(upload_to='tender_dossiers/', blank=True, null=True, help_text="Upload main tender PDF directly from your computer")
    pdf_url = models.CharField(max_length=500, blank=True, null=True, help_text="Or paste link/URL to official Tender Dossier / BOQ PDF")
    pdf_name = models.CharField(max_length=255, blank=True, null=True, help_text="File display name e.g. Tender-Dossier-2026.pdf")
    description = models.TextField(blank=True, null=True, help_text="Detailed opportunity overview and background")
    requirements = models.TextField(blank=True, null=True, help_text="Scope of supply, quality specifications, and exporter eligibility")
    submission_portal = models.CharField(max_length=500, blank=True, null=True, help_text="Where bids/proposals should be submitted")
    contact_email = models.CharField(max_length=255, blank=True, null=True, help_text="Official procurement department email")
    status = models.CharField(max_length=50, default='Active', help_text="Status: Active, Open Tender, Expression of Interest, etc.")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

class OpportunityDocument(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    opportunity = models.ForeignKey(ArabOpportunity, on_delete=models.CASCADE, related_name='documents')
    title = models.CharField(max_length=255, help_text="e.g. Technical Specifications, Bill of Quantities (BOQ), Exporter Bid Form")
    file = models.FileField(upload_to='opportunity_documents/', blank=True, null=True, help_text="Upload document directly from computer")
    external_url = models.CharField(max_length=500, blank=True, null=True, help_text="Or paste external PDF URL (Google Drive, official portal, etc.)")
    file_size_display = models.CharField(max_length=50, blank=True, default='', help_text="Optional label e.g. 1.8 MB or 30 Pages")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.title} - {self.opportunity.title}"

class SupplierCatalog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    supplier = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='catalog_items')
    product_name = models.CharField(max_length=255)
    category = models.CharField(max_length=100, blank=True, null=True)
    hs_code = models.CharField(max_length=50, blank=True, null=True)
    moq = models.IntegerField(null=True, blank=True)
    indicative_price = models.FloatField(null=True, blank=True)
    unit = models.CharField(max_length=50, blank=True, null=True)
    currency = models.CharField(max_length=10, default='USD')
    images = models.JSONField(default=list, blank=True)
    description = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.product_name} - {self.supplier.company_name}"


class ProductLike(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    buyer = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='liked_products')
    product = models.ForeignKey(SupplierCatalog, on_delete=models.CASCADE, related_name='likes')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('buyer', 'product')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.buyer.company_name} liked {self.product.product_name}"


class Notification(models.Model):
    TYPE_CHOICES = (
        ('product_viewed', 'Product Viewed by Buyer'),
        ('product_like', 'Product Liked'),
        ('quote_request', 'Quote Requested on Product'),
        ('quote_received', 'Supplier Quoted Requirement'),
        ('quote_accepted', 'Quote Accepted'),
        ('counter_quote', 'Counter-Offer Proposal'),
        ('trade_desk', 'Trade Desk Update'),
        ('new_rfq', 'New RFQ Matching Your Category'),
        ('new_opportunity', 'New Trade Opportunity'),
        ('new_knowledge', 'New Knowledge Article'),
        ('supplier_review', 'Supplier Review & Rating'),
        ('general', 'General Notification'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='notifications')
    sender = models.ForeignKey(Profile, on_delete=models.SET_NULL, null=True, blank=True, related_name='sent_notifications')
    notification_type = models.CharField(max_length=50, choices=TYPE_CHOICES, default='general')
    title = models.CharField(max_length=255)
    message = models.TextField()
    link = models.CharField(max_length=255, blank=True, default='')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Notification for {self.recipient.company_name}: {self.title}"


import re

PHONE_REGEX = re.compile(
    r'(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,5}|(?:\d[\s.-]*){8,14}\d'
)
EMAIL_REGEX = re.compile(
    r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
)
URL_REGEX = re.compile(
    r'(?:https?:\/\/|www\.)\S+|wa\.me\/\S+|chat\.whatsapp\.com\/\S+'
)

def shield_text_content(text: str) -> tuple[str, bool]:
    if not text:
        return text or "", False

    shielded = False
    new_text = str(text)

    if URL_REGEX.search(new_text):
        new_text = URL_REGEX.sub('[Link masked by Trade Shield]', new_text)
        shielded = True

    if EMAIL_REGEX.search(new_text):
        new_text = EMAIL_REGEX.sub('[Email masked by Trade Shield]', new_text)
        shielded = True

    if PHONE_REGEX.search(new_text):
        new_text = PHONE_REGEX.sub('[Phone number masked by Trade Shield]', new_text)
        shielded = True

    return new_text, shielded


class LeadQualificationDesk(models.Model):
    STATUS_CHOICES = (
        ('inquiry_open', 'Inquiry Open'),
        ('under_negotiation', 'Under Qualification & Negotiation'),
        ('terms_agreed', 'Terms Qualified & Agreed'),
        ('closed_rejected', 'Closed / Unqualified'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfq = models.ForeignKey(RFQRequest, on_delete=models.CASCADE, related_name='lead_desks')
    quote = models.ForeignKey(RFQQuote, on_delete=models.SET_NULL, null=True, blank=True, related_name='lead_desks')
    buyer = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='buyer_lead_desks')
    supplier = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='supplier_lead_desks')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='inquiry_open')

    # Verified negotiated terms (mutually agreed)
    agreed_price = models.FloatField(null=True, blank=True)
    agreed_currency = models.CharField(max_length=10, default='USD')
    agreed_incoterm = models.CharField(max_length=20, default='FOB')
    agreed_timeline_days = models.IntegerField(null=True, blank=True)
    agreed_sample_terms = models.CharField(max_length=255, blank=True, default='')
    agreed_payment_terms = models.CharField(max_length=255, blank=True, default='')
    agreed_compliance = models.CharField(max_length=255, blank=True, default='')

    # Counter proposal tracking with mutual acceptance across all parameters
    last_counter_type = models.CharField(max_length=30, default='price')  # 'price', 'timeline', 'sample', 'payment', 'compliance'
    last_counter_by = models.CharField(max_length=20, blank=True, default='')  # 'buyer' or 'supplier'
    last_counter_summary = models.CharField(max_length=255, blank=True, default='')
    last_counter_price = models.FloatField(null=True, blank=True)
    last_counter_currency = models.CharField(max_length=10, default='USD')
    last_counter_incoterm = models.CharField(max_length=20, default='FOB')
    last_counter_timeline_days = models.IntegerField(null=True, blank=True)
    last_counter_sample_terms = models.CharField(max_length=255, blank=True, default='')
    last_counter_payment_terms = models.CharField(max_length=255, blank=True, default='')
    last_counter_compliance = models.CharField(max_length=255, blank=True, default='')
    counter_status = models.CharField(max_length=30, default='none')  # 'none', 'pending', 'accepted', 'declined'

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"Trade Desk: {self.rfq.product_title} ({self.buyer.company_name} ↔ {self.supplier.company_name})"


class LeadQualificationMessage(models.Model):
    MESSAGE_TYPES = (
        ('system_bot', 'Automated First Responder Bot'),
        ('counter_price', 'Counter Target Price'),
        ('revise_timeline', 'Delivery Timeline Revision'),
        ('sample_request', 'Sample & Lab Test Inquiry'),
        ('compliance_request', 'Certifications & Compliance Check'),
        ('payment_terms', 'Payment Terms Proposal'),
        ('shielded_note', 'Shielded Clarification Note'),
        ('terms_agreed', 'Mutual Agreement Confirmation'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    desk = models.ForeignKey(LeadQualificationDesk, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(Profile, on_delete=models.SET_NULL, null=True, blank=True, related_name='trade_messages')
    sender_role = models.CharField(max_length=20, default='system')  # 'buyer', 'supplier', 'system'
    message_type = models.CharField(max_length=50, choices=MESSAGE_TYPES, default='system_bot')
    content = models.TextField(blank=True, default='')
    data_payload = models.JSONField(default=dict, blank=True)
    is_shielded = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"Msg [{self.message_type}] in {self.desk.id}"


class SupplierReview(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    supplier = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='reviews_received')
    buyer = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='reviews_given')
    rfq = models.ForeignKey(RFQRequest, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviews')
    desk = models.ForeignKey(LeadQualificationDesk, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviews')
    rating = models.IntegerField(default=5)  # 1 to 5 stars
    review_title = models.CharField(max_length=255, blank=True, default='')
    review_text = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Review for {self.supplier.company_name} by {self.buyer.company_name} ({self.rating}★)"


from django.db.models.signals import post_save
from django.dispatch import receiver

@receiver(post_save, sender=KnowledgeArticle)
def notify_suppliers_on_new_knowledge(sender, instance, created, **kwargs):
    if created:
        try:
            suppliers = Profile.objects.filter(role='supplier')
            notifications = [
                Notification(
                    recipient=sup,
                    notification_type='new_knowledge',
                    title=f"New Knowledge Resource: {instance.title}",
                    message=f"A new trade guide '{instance.title}' ({instance.category}) has been published. Read the compliance guidelines and export checklist now.",
                    link=f"/knowledge/{instance.id}"
                )
                for sup in suppliers
            ]
            if notifications:
                Notification.objects.bulk_create(notifications)
                try:
                    from .fcm import dispatch_push_notification
                    for notif in notifications:
                        if notif.recipient and getattr(notif.recipient, 'fcm_token', None):
                            dispatch_push_notification(
                                recipient_profile=notif.recipient,
                                title=notif.title,
                                body=notif.message,
                                link=notif.link
                            )
                except Exception:
                    pass
        except Exception:
            pass


@receiver(post_save, sender=ArabOpportunity)
def notify_suppliers_on_new_opportunity(sender, instance, created, **kwargs):
    if created:
        try:
            suppliers = Profile.objects.filter(role='supplier')
            country_sector = f"{instance.country or 'Arab region'} · {instance.sector or 'Export'}"
            notifications = [
                Notification(
                    recipient=sup,
                    notification_type='new_opportunity',
                    title=f"New Trade Opportunity: {instance.title}",
                    message=f"A high-value opportunity ({country_sector}) is now open for bidding. Review specifications and submit your bid.",
                    link=f"/opportunities/{instance.id}"
                )
                for sup in suppliers
            ]
            if notifications:
                Notification.objects.bulk_create(notifications)
                try:
                    from .fcm import dispatch_push_notification
                    for notif in notifications:
                        if notif.recipient and getattr(notif.recipient, 'fcm_token', None):
                            dispatch_push_notification(
                                recipient_profile=notif.recipient,
                                title=notif.title,
                                body=notif.message,
                                link=notif.link
                            )
                except Exception:
                    pass
        except Exception:
            pass


@receiver(post_save, sender=Notification)
def dispatch_push_on_notification_created(sender, instance, created, **kwargs):
    if created and instance.recipient:
        try:
            from .fcm import dispatch_push_notification
            dispatch_push_notification(
                recipient_profile=instance.recipient,
                title=instance.title,
                body=instance.message,
                link=instance.link or "/notifications"
            )
        except Exception:
            pass


class PaymentTransaction(models.Model):
    PLAN_CHOICES = (
        ('single', 'Single Buy Lead Pass'),
        ('annual', 'Pro Annual Subscription'),
    )
    STATUS_CHOICES = (
        ('created', 'Order Created'),
        ('paid', 'Payment Successful'),
        ('failed', 'Payment Failed'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='payments')
    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, default='annual')
    rfq = models.ForeignKey(RFQRequest, on_delete=models.SET_NULL, null=True, blank=True, related_name='payments')
    amount = models.IntegerField(help_text="Amount in paise (e.g. 999900 = Rs 9,999)")
    currency = models.CharField(max_length=10, default='INR')
    razorpay_order_id = models.CharField(max_length=100, unique=True)
    razorpay_payment_id = models.CharField(max_length=100, blank=True, default='')
    razorpay_signature = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='created')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'trade_payment_transaction'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.plan} - {self.status} (INR {self.amount / 100:.2f})"

