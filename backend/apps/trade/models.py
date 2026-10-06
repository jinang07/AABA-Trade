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
    destination_country = models.CharField(max_length=100, blank=True, null=True)
    destination_port = models.CharField(max_length=100, blank=True, null=True)
    decision_deadline = models.CharField(max_length=100, default='')
    quality_specs = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=30, default='open')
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

    def __str__(self):
        return f"Quote for {self.rfq.product_title} by {self.supplier.company_name}"

class TradeOrder(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order_number = models.CharField(max_length=100, unique=True)
    rfq = models.ForeignKey(RFQRequest, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    quote = models.ForeignKey(RFQQuote, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    buyer = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='buyer_orders')
    supplier = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name='supplier_orders')
    product_title = models.CharField(max_length=255)
    total_value = models.FloatField(null=True, blank=True)
    currency = models.CharField(max_length=10, default='USD')
    port_of_loading = models.CharField(max_length=100, blank=True, null=True)
    destination_port = models.CharField(max_length=100, blank=True, null=True)
    status = models.CharField(max_length=50, default='contract')
    container_number = models.CharField(max_length=100, blank=True, null=True)
    vessel_tracking_url = models.CharField(max_length=500, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.order_number}: {self.product_title}"

class OrderMilestone(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(TradeOrder, on_delete=models.CASCADE, related_name='milestones')
    sequence = models.IntegerField(default=1)
    title = models.CharField(max_length=255)
    completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True, null=True)

    class Meta:
        ordering = ['sequence']

    def __str__(self):
        return f"{self.order.order_number} - {self.sequence}. {self.title}"

class OrderDocument(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(TradeOrder, on_delete=models.CASCADE, related_name='documents')
    doc_type = models.CharField(max_length=100)
    file_name = models.CharField(max_length=255)
    file_url = models.TextField(blank=True, null=True)
    uploaded_by = models.ForeignKey(Profile, on_delete=models.SET_NULL, null=True, blank=True, related_name='uploaded_documents')
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-uploaded_at']

    def __str__(self):
        return f"{self.doc_type} - {self.file_name}"

class PaymentTracking(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.OneToOneField(TradeOrder, on_delete=models.CASCADE, related_name='payment')
    status = models.CharField(max_length=50, default='pending')
    currency = models.CharField(max_length=10, default='USD')
    amount = models.FloatField(null=True, blank=True)
    swift_reference = models.CharField(max_length=100, blank=True, null=True)
    remittance_date = models.DateField(null=True, blank=True)
    ebrc_number = models.CharField(max_length=100, blank=True, null=True)
    ebrc_filing_date = models.DateField(null=True, blank=True)
    bank_name = models.CharField(max_length=255, blank=True, null=True)

    def __str__(self):
        return f"Payment for {self.order.order_number} ({self.status})"

class KnowledgeArticle(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=255)
    category = models.CharField(max_length=100)
    region = models.CharField(max_length=100, blank=True, null=True)
    summary = models.TextField(blank=True, null=True)
    body = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

class ArabOpportunity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=255)
    country = models.CharField(max_length=100, blank=True, null=True)
    sector = models.CharField(max_length=100, blank=True, null=True)
    buyer_entity = models.CharField(max_length=255, blank=True, null=True)
    value_usd = models.FloatField(null=True, blank=True)
    deadline = models.CharField(max_length=100, blank=True, null=True)
    source_url = models.CharField(max_length=500, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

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
    description = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.product_name} - {self.supplier.company_name}"
