from rest_framework.authentication import TokenAuthentication
import uuid
import datetime
from django.utils import timezone
from django.db.models import Avg, Count, Sum, Q
from rest_framework import viewsets, status, exceptions
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAuthenticatedOrReadOnly, IsAdminUser
from apps.accounts.views import _recalculate_tier
from apps.accounts.models import Profile
from .models import (
    RFQRequest, RFQQuote, RFQUnlock, KnowledgeArticle,
    ArabOpportunity, SupplierCatalog, ProductLike, Notification,
    LeadQualificationDesk, LeadQualificationMessage, SupplierReview,
    shield_text_content
)
from .serializers import (
    RFQRequestSerializer, RFQQuoteSerializer, RFQUnlockSerializer,
    KnowledgeArticleSerializer, ArabOpportunitySerializer, SupplierCatalogSerializer,
    ProductLikeSerializer, NotificationSerializer,
    LeadQualificationDeskSerializer, LeadQualificationMessageSerializer, SupplierReviewSerializer
)


def is_valid_uuid(val):
    if not val:
        return False
    try:
        uuid.UUID(str(val))
        return True
    except (ValueError, AttributeError, TypeError):
        return False


def cleanup_expired_fulfilled_rfqs():
    cutoff = timezone.now() - datetime.timedelta(days=2)
    # Clean up trade desks associated with closed or fulfilled requirements older than 48 hours
    LeadQualificationDesk.objects.filter(
        Q(rfq__status__in=['fulfilled', 'fulfillment', 'closed'], rfq__fulfilled_at__isnull=False, rfq__fulfilled_at__lt=cutoff) |
        Q(status='terms_agreed', updated_at__lt=cutoff)
    ).delete()
    # Clean up fulfilled requirements older than 48 hours (cascade deletes remaining objects)
    RFQRequest.objects.filter(
        status__in=['fulfilled', 'fulfillment', 'closed'],
        fulfilled_at__isnull=False,
        fulfilled_at__lt=cutoff
    ).delete()


class RFQRequestViewSet(viewsets.ModelViewSet):
    queryset = RFQRequest.objects.all().order_by('-created_at')
    serializer_class = RFQRequestSerializer
    # Read is public (suppliers browse RFQs without logging in); writes require auth.
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        try:
            cleanup_expired_fulfilled_rfqs()
        except Exception:
            pass

        qs = super().get_queryset()
        cutoff = timezone.now() - datetime.timedelta(days=2)
        # Exclude fulfilled RFQs older than 2 days
        qs = qs.exclude(
            status__in=['fulfilled', 'fulfillment'],
            fulfilled_at__isnull=False,
            fulfilled_at__lt=cutoff
        )

        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()

        status_param = self.request.query_params.get('status')
        if status_param:
            if status_param == 'active':
                qs = qs.filter(status__in=['open', 'fulfilled', 'fulfillment'])
            elif ',' in status_param:
                statuses = [s.strip() for s in status_param.split(',')]
                qs = qs.filter(status__in=statuses)
            else:
                qs = qs.filter(status=status_param)

        buyer_id = self.request.query_params.get('buyer_id')
        if buyer_id:
            if is_valid_uuid(buyer_id):
                qs = qs.filter(buyer_id=buyer_id)
            else:
                qs = qs.none()
        limit = self.request.query_params.get('limit')
        if limit and limit.isdigit():
            # Use list slicing after evaluation to avoid blocking further chaining
            qs = qs[:int(limit)]
        return qs

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.status in ['fulfilled', 'fulfillment'] and not instance.fulfilled_at:
            instance.fulfilled_at = timezone.now()
            if not instance.closed_deal_quote:
                accepted_quote = instance.quotes.filter(status='accepted').first()
                if accepted_quote:
                    instance.closed_deal_quote = accepted_quote
            instance.save(update_fields=['fulfilled_at', 'closed_deal_quote'])


    def create(self, request, *args, **kwargs):
        buyer_id = request.data.get('buyer_id') or request.data.get('buyer')
        if buyer_id:
            try:
                from apps.accounts.models import Profile
                profile = Profile.objects.filter(id=buyer_id).first()
                if profile:
                    missing = []
                    if not (profile.company_name and profile.company_name.strip()):
                        missing.append("Company Name")
                    if not (profile.contact_name and profile.contact_name.strip()):
                        missing.append("Contact Person Name")
                    if not (profile.phone and profile.phone.strip()):
                        missing.append("Phone Number")
                    if not (profile.whatsapp and profile.whatsapp.strip()):
                        missing.append("WhatsApp Number")
                    buyer_cr = (profile.company_registration_number or profile.gst_number or '').strip()
                    if not buyer_cr:
                        missing.append("Company Registration Number")
                    if not (profile.country and profile.country.strip()):
                        missing.append("Country")
                    if not (profile.city and profile.city.strip()):
                        missing.append("City")
                    if not (profile.about and len(profile.about.strip()) >= 10):
                        missing.append("Company Overview / About")
                    if not (profile.industry_categories and len(profile.industry_categories) > 0):
                        missing.append("Industry Categories")

                    if missing:
                        return Response(
                            {
                                "detail": f"Profile incomplete. Buyers must complete their profile details before posting requirements. Missing: {', '.join(missing)}",
                                "missing_fields": missing,
                            },
                            status=status.HTTP_400_BAD_REQUEST
                        )
            except Exception:
                pass
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        rfq = serializer.save()
        buyer = rfq.buyer
        if buyer and buyer.role == 'buyer':
            _recalculate_tier(buyer)

        # Notify suppliers of that similar field (Gold and Verified all)
        try:
            rfq_category = (rfq.industry_category or '').strip().lower()
            all_suppliers = Profile.objects.filter(role='supplier')
            matching_suppliers = []

            for sup in all_suppliers:
                sup_cats = [str(c).strip().lower() for c in (sup.industry_categories or [])]
                catalog_cats = [str(c).strip().lower() for c in sup.catalog_items.values_list('category', flat=True)]
                all_cats = set(sup_cats + catalog_cats)

                if not rfq_category or any(rfq_category in c or c in rfq_category for c in all_cats):
                    matching_suppliers.append(sup)

            target_suppliers = matching_suppliers if matching_suppliers else list(all_suppliers)
            buyer_company = (buyer.company_name or 'A verified importer') if buyer else 'An importer'

            notifications = [
                Notification(
                    recipient=sup,
                    sender=buyer,
                    notification_type='new_rfq',
                    title=f"New RFQ in {rfq.industry_category or 'your sector'}: {rfq.product_title}",
                    message=f"{buyer_company} added a new requirement for '{rfq.product_title}' ({rfq.quantity} {rfq.unit}, {rfq.incoterm}). Submit your quotation now!",
                    link=f"/live-rfqs/{rfq.id}"
                )
                for sup in target_suppliers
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
                                link=notif.link or '/live-rfqs'
                            )
                except Exception as push_err:
                    pass
        except Exception:
            pass

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        user_profile_id = str(user_profile.id) if user_profile else None
        if not request.user.is_staff and (not user_profile_id or str(instance.buyer_id) != user_profile_id):
            return Response({'error': 'You do not have permission to update this requirement.'}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        user_profile_id = str(user_profile.id) if user_profile else None
        if not request.user.is_staff and (not user_profile_id or str(instance.buyer_id) != user_profile_id):
            return Response({'error': 'You do not have permission to delete this requirement.'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    def perform_destroy(self, instance):
        buyer = instance.buyer
        instance.delete()
        if buyer and buyer.role == 'buyer':
            _recalculate_tier(buyer)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def unlock_lead(self, request, pk=None):
        rfq = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile or user_profile.role != 'supplier':
            return Response({'error': 'Only suppliers can unlock buyer leads.'}, status=status.HTTP_400_BAD_REQUEST)

        # Security check: Suppliers cannot unlock leads until profile is complete with GST and PAN
        missing = []
        if not (user_profile.gst_number and user_profile.gst_number.strip()):
            missing.append("GST Number (15 digits)")
        if not (user_profile.pan_number and user_profile.pan_number.strip()):
            missing.append("PAN Card Number (10 digits)")
        if not (user_profile.company_name and user_profile.company_name.strip()):
            missing.append("Company Name")
        if not (user_profile.contact_name and user_profile.contact_name.strip()):
            missing.append("Contact Person Name")
        if not (user_profile.phone and user_profile.phone.strip()):
            missing.append("Phone Number")
        if not (user_profile.whatsapp and user_profile.whatsapp.strip()):
            missing.append("WhatsApp Number")
        if not (user_profile.country and user_profile.country.strip()):
            missing.append("Country")
        if not (user_profile.city and user_profile.city.strip()):
            missing.append("City")
        if not (user_profile.about and len(user_profile.about.strip()) >= 10):
            missing.append("Company Overview / About (min 10 characters)")
        if not (user_profile.industry_categories and len(user_profile.industry_categories) > 0):
            missing.append("Industry Categories")

        if missing:
            return Response({
                'detail': f'Profile incomplete. Suppliers must complete their business profile with GST number, PAN card number, and business details before unlocking leads to quote. Missing: {", ".join(missing)}',
                'missing_fields': missing
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check if supplier has an available single lead credit
        if getattr(user_profile, 'single_lead_credits', 0) > 0:
            user_profile.single_lead_credits -= 1
            user_profile.save(update_fields=['single_lead_credits'])
            unlock, created = RFQUnlock.objects.get_or_create(rfq=rfq, supplier=user_profile)
            return Response({
                'status': 'success',
                'detail': f"Single lead for '{rfq.product_title}' unlocked using your Single Lead Pass. You can now submit your quote.",
                'is_unlocked': True,
                'rfq_id': str(rfq.id),
                'remaining_credits': user_profile.single_lead_credits
            })

        has_paid_transaction = PaymentTransaction.objects.filter(
            user=user_profile,
            rfq=rfq,
            plan='single',
            status='paid'
        ).exists() or (user_profile.is_subscribed and user_profile.subscription_plan in ['annual', 'yearly'])

        if not has_paid_transaction:
            return Response({
                'detail': 'Payment required to unlock this lead. Please complete the Razorpay payment of ₹999 + GST.',
                'requires_payment': True,
                'plan': 'single',
                'rfq_id': str(rfq.id),
                'amount': 99900
            }, status=status.HTTP_402_PAYMENT_REQUIRED)

        unlock, created = RFQUnlock.objects.get_or_create(rfq=rfq, supplier=user_profile)
        return Response({
            'status': 'success',
            'detail': f'Single lead for {rfq.product_title} unlocked successfully.',
            'is_unlocked': True,
            'rfq_id': str(rfq.id)
        })


class RFQQuoteViewSet(viewsets.ModelViewSet):
    queryset = RFQQuote.objects.all().order_by('unit_price')
    serializer_class = RFQQuoteSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def create(self, request, *args, **kwargs):
        # Validate that supplier is permitted to submit a quotation
        supplier_id = request.data.get('supplier_id') or request.data.get('supplier')
        rfq_id = request.data.get('rfq_id') or request.data.get('rfq')
        user_profile = getattr(request.user, 'profile', None) if request.user.is_authenticated else None

        supplier = None
        if supplier_id:
            supplier = Profile.objects.filter(id=supplier_id).first() if is_valid_uuid(supplier_id) else None
            if not supplier and str(supplier_id).isdigit():
                supplier = Profile.objects.filter(user_id=int(supplier_id)).first()
            if not supplier:
                supplier = Profile.objects.filter(email__iexact=str(supplier_id)).first()
        elif user_profile:
            supplier = user_profile

        is_admin_or_staff = bool(
            (request.user and (request.user.is_staff or request.user.is_superuser)) or
            (supplier and supplier.user and (supplier.user.is_staff or supplier.user.is_superuser))
        )

        if supplier and supplier.role == 'supplier':
            # Suppliers cannot submit quotes until profile is complete with GST and PAN (unless staff/admin)
            if not is_admin_or_staff:
                missing = []
                if not (supplier.gst_number and supplier.gst_number.strip()):
                    missing.append("GST Number (15 digits)")
                if not (supplier.pan_number and supplier.pan_number.strip()):
                    missing.append("PAN Card Number (10 digits)")
                if not (supplier.company_name and supplier.company_name.strip()):
                    missing.append("Company Name")
                if not (supplier.contact_name and supplier.contact_name.strip()):
                    missing.append("Contact Person Name")
                if not (supplier.phone and supplier.phone.strip()):
                    missing.append("Phone Number")
                if not (supplier.whatsapp and supplier.whatsapp.strip()):
                    missing.append("WhatsApp Number")
                if not (supplier.country and supplier.country.strip()):
                    missing.append("Country")
                if not (supplier.city and supplier.city.strip()):
                    missing.append("City")
                if not (supplier.about and len(supplier.about.strip()) >= 10):
                    missing.append("Company Overview / About (min 10 characters)")
                if not (supplier.industry_categories and len(supplier.industry_categories) > 0):
                    missing.append("Industry Categories")

                if missing:
                    return Response({
                        'detail': f'Profile incomplete. Suppliers must complete their profile with GST number, PAN card number, and business details before submitting quotations. Missing: {", ".join(missing)}',
                        'missing_fields': missing
                    }, status=status.HTTP_400_BAD_REQUEST)

            if rfq_id:
                rfq = RFQRequest.objects.filter(id=rfq_id).first() if is_valid_uuid(rfq_id) else None
                if rfq:
                    is_pro = is_admin_or_staff or bool(
                        supplier.is_subscribed and supplier.subscription_plan not in [None, '', 'free', 'single']
                    )
                    if not is_pro:
                        has_unlock = RFQUnlock.objects.filter(rfq=rfq, supplier=supplier).exists()
                        if not has_unlock:
                            if getattr(supplier, 'single_lead_credits', 0) > 0:
                                supplier.single_lead_credits -= 1
                                supplier.save(update_fields=['single_lead_credits'])
                                RFQUnlock.objects.get_or_create(rfq=rfq, supplier=supplier)
                            else:
                                return Response({
                                    'detail': 'Quotation locked. You must purchase this single lead (₹999 + GST) or hold an AABA Pro Annual subscription to quote on this requirement.'
                                }, status=status.HTTP_403_FORBIDDEN)

                    # Check if an existing quote already exists for this (rfq, supplier) pair
                    existing_quote = RFQQuote.objects.filter(rfq=rfq, supplier=supplier).first()
                    if existing_quote:
                        serializer = self.get_serializer(existing_quote, data=request.data, partial=True)
                        serializer.is_valid(raise_exception=True)
                        self.perform_update(serializer)
                        # Notify buyer of updated quotation
                        if rfq.buyer:
                            company_name = supplier.company_name or 'A verified supplier'
                            notif = Notification.objects.create(
                                recipient=rfq.buyer,
                                sender=supplier,
                                notification_type='quote_received',
                                title=f"Quotation updated by {company_name}",
                                message=f"{company_name} updated their quotation to {existing_quote.currency} {existing_quote.unit_price} ({existing_quote.price_incoterm}) for your requirement '{rfq.product_title}'.",
                                link=f"/my-needs/{rfq.id}"
                            )

                        return Response(serializer.data, status=status.HTTP_200_OK)

        return super().create(request, *args, **kwargs)

    def get_queryset(self):
        qs = super().get_queryset()
        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()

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
            elif str(supplier_id).isdigit():
                qs = qs.filter(supplier__user_id=int(supplier_id))
            else:
                qs = qs.filter(supplier__email__iexact=supplier_id)

        buyer_id = self.request.query_params.get('buyer_id')
        if buyer_id:
            if is_valid_uuid(buyer_id):
                qs = qs.filter(rfq__buyer_id=buyer_id)
            elif str(buyer_id).isdigit():
                qs = qs.filter(rfq__buyer__user_id=int(buyer_id))
            else:
                qs = qs.filter(rfq__buyer__email__iexact=buyer_id)

        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def perform_update(self, serializer):
        instance = self.get_object()
        new_status = serializer.validated_data.get('status')
        if new_status and new_status != instance.status and new_status == 'accepted':
            user = self.request.user
            user_profile = getattr(user, 'profile', None)
            is_admin = bool(user and (user.is_staff or user.is_superuser))
            is_buyer_owner = bool(user_profile and instance.rfq and instance.rfq.buyer_id == user_profile.id)
            if not (is_admin or is_buyer_owner):
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied("Only the buyer who posted this requirement can accept a quote.")
        serializer.save()

    def perform_create(self, serializer):
        if 'supplier' not in serializer.validated_data:
            user_profile = getattr(self.request.user, 'profile', None)
            if user_profile:
                quote = serializer.save(supplier=user_profile)
            else:
                quote = serializer.save()
        else:
            quote = serializer.save()

        rfq = quote.rfq
        supplier = quote.supplier
        buyer = rfq.buyer

        # Buyer notification: buyer will notify if any supplier send quote to their requirement, rest nothing
        if buyer:
            company_name = supplier.company_name or 'A verified supplier'
            notif = Notification.objects.create(
                recipient=buyer,
                sender=supplier,
                notification_type='quote_received',
                title=f"New quote received from {company_name}",
                message=f"{company_name} submitted a quotation of {quote.currency} {quote.unit_price} ({quote.price_incoterm}) for your requirement '{rfq.product_title}'.",
                link=f"/my-needs/{rfq.id}"
            )


    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        is_supplier = instance.supplier == user_profile
        is_buyer = instance.rfq and instance.rfq.buyer == user_profile
        if not request.user.is_staff and not is_supplier and not is_buyer:
            return Response({'error': 'You do not have permission to modify this quotation.'}, status=status.HTTP_403_FORBIDDEN)

        # Protect against closing deal at default terms while negotiation is active
        if request.data.get('status') == 'accepted':
            desk = instance.lead_desks.order_by('-updated_at').first()
            if not desk and instance.rfq and instance.supplier:
                desk = LeadQualificationDesk.objects.filter(rfq=instance.rfq, supplier=instance.supplier).order_by('-updated_at').first()

            if desk and (desk.status == 'under_negotiation' or desk.counter_status == 'pending'):
                return Response({
                    'error': f'Negotiation is currently in progress ({desk.last_counter_summary or "counter offer pending"}). '
                             f'Deal cannot be closed until the negotiated terms are mutually accepted inside the Trade Desk.'
                }, status=status.HTTP_400_BAD_REQUEST)

            # If mutually agreed terms exist in the Trade Desk, apply them to the quotation
            if desk and desk.agreed_price:
                instance.unit_price = desk.agreed_price
                instance.currency = desk.agreed_currency or instance.currency
                instance.price_incoterm = desk.agreed_incoterm or instance.price_incoterm
                if instance.rfq and instance.rfq.quantity:
                    try:
                        instance.total_value = round(float(instance.unit_price) * float(instance.rfq.quantity), 2)
                    except (ValueError, TypeError):
                        pass
                instance.save()
                desk.status = 'terms_agreed'
                desk.save(update_fields=['status'])

        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not request.user.is_staff and instance.supplier != user_profile:
            return Response({'error': 'You do not have permission to delete this quotation.'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    def perform_update(self, serializer):
        old_status = serializer.instance.status
        quote = serializer.save()
        new_status = quote.status

        # If buyer accepted the quote, notify supplier with direct contact details
        if old_status != 'accepted' and new_status == 'accepted':
            rfq = quote.rfq
            supplier = quote.supplier
            buyer = rfq.buyer
            buyer_name = (buyer.company_name or 'The buyer') if buyer else 'The buyer'

            contact_details = []
            if buyer:
                if buyer.contact_name:
                    contact_details.append(f"Contact: {buyer.contact_name}")
                if buyer.phone:
                    contact_details.append(f"Phone: {buyer.phone}")
                if buyer.whatsapp:
                    contact_details.append(f"WhatsApp: {buyer.whatsapp}")
                if buyer.email:
                    contact_details.append(f"Email: {buyer.email}")
            contact_str = " · ".join(contact_details) if contact_details else "Direct contact details unmasked."

            # 1. Mark RFQ as fulfilled and link closing quote & timestamp
            rfq.status = 'fulfilled'
            rfq.fulfilled_at = timezone.now()
            rfq.closed_deal_quote = quote
            rfq.save(update_fields=['status', 'fulfilled_at', 'closed_deal_quote'])

            # 2. Reject other pending quotes on this requirement
            RFQQuote.objects.filter(rfq=rfq).exclude(id=quote.id).filter(status='pending').update(status='rejected')

            # 3. Notify winning supplier
            Notification.objects.create(
                recipient=supplier,
                sender=buyer,
                notification_type='quote_accepted',
                title=f"Quote ACCEPTED by {buyer_name}!",
                message=f"Congratulations! {buyer_name} accepted your quote for '{rfq.product_title}'. You can now contact them directly: {contact_str}",
                link=f"/live-rfqs/{rfq.id}"
            )

            # 4. Notify buyer with winning supplier's contact details (phone, whatsapp, etc.)
            if buyer:
                sup_contact = []
                if supplier.contact_name:
                    sup_contact.append(f"Contact: {supplier.contact_name}")
                if supplier.phone:
                    sup_contact.append(f"Phone: {supplier.phone}")
                if supplier.whatsapp:
                    sup_contact.append(f"WhatsApp: {supplier.whatsapp}")
                if supplier.email:
                    sup_contact.append(f"Email: {supplier.email}")
                sup_str = " · ".join(sup_contact) if sup_contact else "Direct contact details available."

                Notification.objects.create(
                    recipient=buyer,
                    sender=supplier,
                    notification_type='quote_accepted',
                    title=f"Deal Closed with {supplier.company_name}!",
                    message=f"You accepted the quote from {supplier.company_name} for '{rfq.product_title}' at {quote.currency} {quote.unit_price} ({quote.price_incoterm}). Supplier Contact: {sup_str}.",
                    link=f"/my-needs/{rfq.id}"
                )

            # 5. Notify every other supplier who quoted on this RFQ about the closing quote
            other_quotes = RFQQuote.objects.filter(rfq=rfq, status='rejected').select_related('supplier')
            for oq in other_quotes:
                if oq.supplier and oq.supplier != supplier:
                    Notification.objects.create(
                        recipient=oq.supplier,
                        sender=buyer,
                        notification_type='general',
                        title=f"Deal Closed for '{rfq.product_title}'",
                        message=f"The buyer closed the deal for '{rfq.product_title}' at {quote.currency} {quote.unit_price} ({quote.price_incoterm}).",
                        link=f"/live-rfqs/{rfq.id}"
                    )


class KnowledgeArticleViewSet(viewsets.ModelViewSet):
    queryset = KnowledgeArticle.objects.all().order_by('-created_at')
    serializer_class = KnowledgeArticleSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)
        return qs


class ArabOpportunityViewSet(viewsets.ModelViewSet):
    queryset = ArabOpportunity.objects.all().order_by('deadline')
    serializer_class = ArabOpportunitySerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()
        limit = self.request.query_params.get('limit')
        if limit and limit.isdigit():
            qs = qs[:int(limit)]
        return qs


class SupplierCatalogViewSet(viewsets.ModelViewSet):
    queryset = SupplierCatalog.objects.all().order_by('-created_at')
    serializer_class = SupplierCatalogSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()
        supplier_id = self.request.query_params.get('supplier_id')
        if supplier_id:
            if is_valid_uuid(supplier_id):
                qs = qs.filter(supplier_id=supplier_id)
            else:
                qs = qs.none()
        return qs

    def perform_create(self, serializer):
        user_profile = getattr(self.request.user, 'profile', None)
        if user_profile and user_profile.role == 'supplier':
            serializer.save(supplier=user_profile)
        else:
            serializer.save()

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not request.user.is_staff and instance.supplier != user_profile:
            return Response({'error': 'You do not have permission to update this product.'}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not request.user.is_staff and instance.supplier != user_profile:
            return Response({'error': 'You do not have permission to delete this product.'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def toggle_like(self, request, pk=None):
        product = self.get_object()
        buyer_profile = getattr(request.user, 'profile', None)
        if not buyer_profile:
            return Response({'error': 'User profile not found'}, status=status.HTTP_400_BAD_REQUEST)

        existing_like = ProductLike.objects.filter(buyer=buyer_profile, product=product).first()
        if existing_like:
            existing_like.delete()
            is_liked = False
        else:
            ProductLike.objects.create(buyer=buyer_profile, product=product)
            is_liked = True

            # Notify supplier that buyer liked their product
            if product.supplier and product.supplier != buyer_profile:
                buyer_name = buyer_profile.company_name or 'A buyer'
                Notification.objects.create(
                    recipient=product.supplier,
                    sender=buyer_profile,
                    notification_type='product_like',
                    title=f"{buyer_name} liked your product",
                    message=f"{buyer_name} has shown interest in your product '{product.product_name}'.",
                    link=f"/suppliers/{product.supplier.id}" if product.supplier else "/workspace"
                )

        return Response({
            'status': 'success',
            'is_liked': is_liked,
            'likes_count': product.likes.count()
        })

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def request_quote(self, request, pk=None):
        product = self.get_object()
        buyer_profile = getattr(request.user, 'profile', None)
        if not buyer_profile:
            return Response({'error': 'User profile not found'}, status=status.HTTP_400_BAD_REQUEST)

        notes = request.data.get('notes', '')
        quantity = request.data.get('quantity')
        unit = request.data.get('unit') or product.unit or 'Units'

        qty_str = f" for {quantity} {unit}" if quantity else ""

        # Notify supplier
        if product.supplier:
            buyer_name = buyer_profile.company_name or 'A buyer'
            msg = f"{buyer_name} has requested a quote{qty_str} on your product '{product.product_name}'."
            if notes:
                msg += f" Note: {notes}"
            Notification.objects.create(
                recipient=product.supplier,
                sender=buyer_profile,
                notification_type='quote_request',
                title=f"Quote request from {buyer_name}",
                message=msg,
                link=f"/suppliers/{product.supplier.id}" if product.supplier else "/workspace"
            )

        return Response({
            'status': 'success',
            'detail': 'Quote request sent to supplier successfully'
        })

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def track_view(self, request, pk=None):
        product = self.get_object()
        viewer_profile = getattr(request.user, 'profile', None)
        if not viewer_profile:
            return Response({'error': 'Profile not found'}, status=status.HTTP_400_BAD_REQUEST)

        # Notify supplier if viewer is a buyer (and not the supplier themselves)
        if viewer_profile.role == 'buyer' and product.supplier and product.supplier != viewer_profile:
            from django.utils import timezone
            from datetime import timedelta
            recent_cutoff = timezone.now() - timedelta(hours=2)
            already_notified = Notification.objects.filter(
                recipient=product.supplier,
                notification_type='product_viewed',
                title=f"A buyer is viewing your product: {product.product_name}",
                created_at__gte=recent_cutoff
            ).exists()

            if not already_notified:
                # Do not expose any company information about the buyer
                Notification.objects.create(
                    recipient=product.supplier,
                    sender=None,  # Intentionally None: "without exposing any information abut company"
                    notification_type='product_viewed',
                    title=f"A buyer is viewing your product: {product.product_name}",
                    message=f"An interested buyer in the catalog is looking at your product '{product.product_name}'. Keep your catalog updated and competitive.",
                    link=f"/suppliers/{product.supplier.id}" if product.supplier else "/workspace"
                )

        return Response({'status': 'view tracked'})


class NotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.all().order_by('-created_at')
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user_profile = getattr(self.request.user, 'profile', None)
        if not user_profile:
            return Notification.objects.none()
        qs = Notification.objects.filter(recipient=user_profile).order_by('-created_at')

        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()

        unread_only = self.request.query_params.get('unread')
        if unread_only in ['true', '1', 'True']:
            qs = qs.filter(is_read=False)

        recipient_id = self.request.query_params.get('recipient_id')
        if recipient_id and is_valid_uuid(recipient_id):
            qs = qs.filter(recipient_id=recipient_id)

        return qs

    @action(detail=True, methods=['post'])
    def mark_as_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=['is_read'])
        return Response({'status': 'marked as read'})

    @action(detail=False, methods=['post'])
    def mark_all_as_read(self, request):
        user_profile = getattr(request.user, 'profile', None)
        if user_profile:
            Notification.objects.filter(recipient=user_profile, is_read=False).update(is_read=True)
        return Response({'status': 'all marked as read'})

    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        user_profile = getattr(request.user, 'profile', None)
        count = Notification.objects.filter(recipient=user_profile, is_read=False).count() if user_profile else 0
        return Response({'unread_count': count})

    @action(detail=False, methods=['post'])
    def test_push(self, request):
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'Profile not found'}, status=400)
        
        notif = Notification.objects.create(
            recipient=user_profile,
            notification_type='general',
            title='🔔 Test Push Alert',
            message='Real-time trade alert popped up on your device successfully!',
            link='/notifications'
        )
        has_token = bool(user_profile.fcm_token and user_profile.fcm_token.strip())
        return Response({
            'success': True,
            'message': 'Notification created and push notification sent',
            'has_fcm_token': has_token,
            'notification_id': str(notif.id)
        })


class RFQUnlockViewSet(viewsets.ModelViewSet):
    queryset = RFQUnlock.objects.all().order_by('-created_at')
    serializer_class = RFQUnlockSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user_profile = getattr(self.request.user, 'profile', None)
        if not user_profile:
            return RFQUnlock.objects.none()
        qs = RFQUnlock.objects.filter(supplier=user_profile) if user_profile.role == 'supplier' else RFQUnlock.objects.all()

        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()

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

        return qs

    def perform_create(self, serializer):
        user_profile = getattr(self.request.user, 'profile', None)
        serializer.save(supplier=user_profile)


class LeadQualificationDeskViewSet(viewsets.ModelViewSet):
    queryset = LeadQualificationDesk.objects.all().order_by('-updated_at')
    serializer_class = LeadQualificationDeskSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        cleanup_expired_fulfilled_rfqs()
        user = self.request.user
        user_profile = getattr(user, 'profile', None)
        if not user_profile:
            return LeadQualificationDesk.objects.none()

        cutoff = timezone.now() - datetime.timedelta(days=2)

        if user.is_staff or user.is_superuser:
            qs = LeadQualificationDesk.objects.all().order_by('-updated_at')
        else:
            qs = LeadQualificationDesk.objects.filter(
                Q(buyer=user_profile) | Q(supplier=user_profile)
            ).order_by('-updated_at')

        # Cleanly exclude closed requirements / agreed desks older than 48 hours
        qs = qs.exclude(
            Q(rfq__status__in=['fulfilled', 'fulfillment', 'closed'], rfq__fulfilled_at__isnull=False, rfq__fulfilled_at__lt=cutoff) |
            Q(status='terms_agreed', updated_at__lt=cutoff)
        )

        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            if is_valid_uuid(id_param):
                qs = qs.filter(id=id_param)
            else:
                qs = qs.none()

        rfq_id = self.request.query_params.get('rfq_id')
        if rfq_id and is_valid_uuid(rfq_id):
            qs = qs.filter(rfq_id=rfq_id)

        supplier_id = self.request.query_params.get('supplier_id')
        if supplier_id and is_valid_uuid(supplier_id):
            qs = qs.filter(supplier_id=supplier_id)

        buyer_id = self.request.query_params.get('buyer_id')
        if buyer_id and is_valid_uuid(buyer_id):
            qs = qs.filter(buyer_id=buyer_id)

        return qs

    def create(self, request, *args, **kwargs):
        rfq_id = request.data.get('rfq_id') or request.data.get('rfq')
        supplier_id = request.data.get('supplier_id') or request.data.get('supplier')
        quote_id = request.data.get('quote_id') or request.data.get('quote')

        if not rfq_id or not is_valid_uuid(rfq_id):
            return Response({'error': 'Valid rfq_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        rfq = RFQRequest.objects.filter(id=rfq_id).first()
        if not rfq:
            return Response({'error': 'RFQ requirement not found.'}, status=status.HTTP_404_NOT_FOUND)

        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'Authenticated profile required.'}, status=status.HTTP_401_UNAUTHORIZED)

        # Determine buyer and supplier
        if user_profile.role == 'buyer':
            buyer = user_profile
            if not supplier_id or not is_valid_uuid(supplier_id):
                return Response({'error': 'supplier_id is required when initiated by buyer.'}, status=status.HTTP_400_BAD_REQUEST)
            supplier = Profile.objects.filter(id=supplier_id).first()
        else:
            supplier = user_profile
            buyer = rfq.buyer

        if not buyer or not supplier:
            return Response({'error': 'Could not resolve buyer and supplier profiles.'}, status=status.HTTP_400_BAD_REQUEST)

        # Find quote if not provided
        quote = None
        if quote_id and is_valid_uuid(quote_id):
            quote = RFQQuote.objects.filter(id=quote_id).first()
        if not quote:
            quote = RFQQuote.objects.filter(rfq=rfq, supplier=supplier).first()

        desk, created = LeadQualificationDesk.objects.get_or_create(
            rfq=rfq,
            supplier=supplier,
            defaults={
                'buyer': buyer,
                'quote': quote,
                'status': 'inquiry_open',
                'agreed_price': quote.unit_price if quote else rfq.target_price,
                'agreed_currency': quote.currency if quote else rfq.currency,
                'agreed_incoterm': quote.price_incoterm if quote else rfq.incoterm,
                'agreed_timeline_days': quote.production_days if quote else None,
            }
        )

        if created:
            # Post automated First Responder Bot greeting
            LeadQualificationMessage.objects.create(
                desk=desk,
                sender=None,
                sender_role='system',
                message_type='system_bot',
                content=(
                    f"AABA Automated Trade Desk initialized for '{rfq.product_title}'. "
                    f"Buyer ({buyer.company_name}) and Exporter ({supplier.company_name}) can now negotiate "
                    f"pricing, delivery timelines, and sample requirements securely in this qualified thread. "
                    f"Direct telephone and email contact exchange is shielded to protect trade integrity and maintain verified exporter standards."
                ),
                data_payload={
                    'rfq_title': rfq.product_title,
                    'quantity': f"{rfq.quantity} {rfq.unit}",
                    'target_price': f"{rfq.currency} {rfq.target_price}" if rfq.target_price else None,
                    'initial_quote': f"{quote.currency} {quote.unit_price}" if quote else None,
                }
            )

        serializer = self.get_serializer(desk)
        return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def send_message(self, request, pk=None):
        desk = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)

        is_buyer = desk.buyer == user_profile
        is_supplier = desk.supplier == user_profile
        if not request.user.is_staff and not is_buyer and not is_supplier:
            return Response({'error': 'You are not a participant in this trade qualification desk.'}, status=status.HTTP_403_FORBIDDEN)

        sender_role = 'buyer' if is_buyer else ('supplier' if is_supplier else 'system')
        message_type = request.data.get('message_type', 'shielded_note')
        raw_content = request.data.get('content', '')
        data_payload = request.data.get('data_payload', {})
        if not isinstance(data_payload, dict):
            data_payload = {}

        # Run Anti-Circumvention Content Shield
        cleaned_content, is_shielded = shield_text_content(raw_content)

        # Update structured negotiated terms on desk if applicable
        if message_type == 'counter_price':
            if 'price' in data_payload:
                try:
                    price_val = float(data_payload['price'])
                    curr_val = str(data_payload.get('currency', desk.agreed_currency or 'USD'))
                    inco_val = str(data_payload.get('incoterm', desk.agreed_incoterm or 'FOB'))
                    desk.last_counter_type = 'price'
                    desk.last_counter_by = sender_role
                    desk.last_counter_price = price_val
                    desk.last_counter_currency = curr_val
                    desk.last_counter_incoterm = inco_val
                    desk.last_counter_summary = f"{curr_val} {price_val} ({inco_val})"
                    desk.counter_status = 'pending'
                except (ValueError, TypeError):
                    pass
            desk.status = 'under_negotiation'

        elif message_type == 'revise_timeline':
            if 'timeline_days' in data_payload:
                try:
                    days_val = int(data_payload['timeline_days'])
                    desk.last_counter_type = 'timeline'
                    desk.last_counter_by = sender_role
                    desk.last_counter_timeline_days = days_val
                    desk.last_counter_summary = f"{days_val} days delivery timeline"
                    desk.counter_status = 'pending'
                except (ValueError, TypeError):
                    pass
            desk.status = 'under_negotiation'

        elif message_type == 'sample_request':
            sample_val = str(data_payload.get('sample_terms') or data_payload.get('sample_offer') or '')
            if sample_val:
                desk.last_counter_type = 'sample'
                desk.last_counter_by = sender_role
                desk.last_counter_sample_terms = sample_val
                desk.last_counter_summary = f"Sample: {sample_val}"
                desk.counter_status = 'pending'
            desk.status = 'under_negotiation'

        elif message_type == 'payment_terms':
            payment_val = str(data_payload.get('payment_terms') or '')
            if payment_val:
                desk.last_counter_type = 'payment'
                desk.last_counter_by = sender_role
                desk.last_counter_payment_terms = payment_val
                desk.last_counter_summary = f"Payment: {payment_val}"
                desk.counter_status = 'pending'
            desk.status = 'under_negotiation'

        elif message_type == 'compliance_request':
            comp_val = str(data_payload.get('certification') or data_payload.get('compliance') or '')
            if comp_val:
                desk.last_counter_type = 'compliance'
                desk.last_counter_by = sender_role
                desk.last_counter_compliance = comp_val
                desk.last_counter_summary = f"Compliance: {comp_val}"
                desk.counter_status = 'pending'
            desk.status = 'under_negotiation'

        desk.save()

        # Create message record
        msg = LeadQualificationMessage.objects.create(
            desk=desk,
            sender=user_profile,
            sender_role=sender_role,
            message_type=message_type,
            content=cleaned_content,
            data_payload=data_payload,
            is_shielded=is_shielded
        )

        # Notify counter-party
        recipient = desk.supplier if is_buyer else desk.buyer
        sender_name = user_profile.company_name or ('The buyer' if is_buyer else 'The exporter')
        
        type_titles = {
            'counter_price': f"Counter price proposal from {sender_name}",
            'revise_timeline': f"Delivery timeline revision requested by {sender_name}",
            'sample_request': f"Sample request from {sender_name}",
            'compliance_request': f"Compliance specifications check from {sender_name}",
            'payment_terms': f"Payment terms proposal from {sender_name}",
            'shielded_note': f"New message from {sender_name}",
        }
        
        is_counter_proposal = message_type in ['counter_price', 'revise_timeline', 'sample_request', 'payment_terms', 'compliance_request']
        notif_type = 'counter_quote' if is_counter_proposal else 'trade_desk'

        Notification.objects.create(
            recipient=recipient,
            sender=user_profile,
            notification_type=notif_type,
            title=type_titles.get(message_type, f"Trade Desk update: {desk.rfq.product_title}"),
            message=(
                f"{sender_name} proposed {desk.last_counter_summary or message_type.replace('_', ' ')} for requirement '{desk.rfq.product_title}'. Please review and accept in Trade Desk."
                if is_counter_proposal
                else f"{sender_name} sent a message in Trade Desk for requirement '{desk.rfq.product_title}'."
            ),
            link=f"/trade-desk?deskId={desk.id}"
        )

        desk_serializer = LeadQualificationDeskSerializer(desk)
        msg_serializer = LeadQualificationMessageSerializer(msg)
        return Response({
            'message': msg_serializer.data,
            'desk': desk_serializer.data,
            'shield_triggered': is_shielded
        }, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def accept_counter(self, request, pk=None):
        desk = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)

        is_buyer = desk.buyer == user_profile
        is_supplier = desk.supplier == user_profile
        if not request.user.is_staff and not is_buyer and not is_supplier:
            return Response({'error': 'Unauthorized.'}, status=status.HTTP_403_FORBIDDEN)

        caller_role = 'buyer' if is_buyer else ('supplier' if is_supplier else 'staff')

        if desk.counter_status != 'pending':
            return Response({'error': 'There is no pending counter-offer to accept.'}, status=status.HTTP_400_BAD_REQUEST)

        # Proposer cannot accept their own counter
        if desk.last_counter_by == caller_role:
            return Response({
                'error': f'You proposed this counter ({desk.last_counter_summary}). Only the other party can accept it.'
            }, status=status.HTTP_400_BAD_REQUEST)

        counter_type = desk.last_counter_type or 'price'
        agreement_desc = ""

        if counter_type == 'price' and desk.last_counter_price:
            desk.agreed_price = desk.last_counter_price
            desk.agreed_currency = desk.last_counter_currency or desk.agreed_currency
            desk.agreed_incoterm = desk.last_counter_incoterm or desk.agreed_incoterm
            if desk.last_counter_timeline_days:
                desk.agreed_timeline_days = desk.last_counter_timeline_days
            agreement_desc = f"price of {desk.agreed_currency} {desk.agreed_price} ({desk.agreed_incoterm})"
        elif counter_type == 'timeline' and desk.last_counter_timeline_days:
            desk.agreed_timeline_days = desk.last_counter_timeline_days
            agreement_desc = f"delivery timeline of {desk.agreed_timeline_days} days"
        elif counter_type == 'sample' and desk.last_counter_sample_terms:
            desk.agreed_sample_terms = desk.last_counter_sample_terms
            agreement_desc = f"sample terms: '{desk.agreed_sample_terms}'"
        elif counter_type == 'payment' and desk.last_counter_payment_terms:
            desk.agreed_payment_terms = desk.last_counter_payment_terms
            agreement_desc = f"payment terms: '{desk.agreed_payment_terms}'"
        elif counter_type == 'compliance' and desk.last_counter_compliance:
            desk.agreed_compliance = desk.last_counter_compliance
            agreement_desc = f"compliance standard: '{desk.agreed_compliance}'"
        else:
            agreement_desc = desk.last_counter_summary or "counter terms"

        desk.counter_status = 'accepted'
        desk.save()

        # Sync linked quote with accepted terms immediately
        quote = desk.quote or desk.rfq.quotes.filter(supplier=desk.supplier).first()
        if quote:
            if desk.agreed_price:
                quote.unit_price = desk.agreed_price
                quote.currency = desk.agreed_currency or quote.currency
                quote.price_incoterm = desk.agreed_incoterm or quote.price_incoterm
                if desk.rfq and desk.rfq.quantity:
                    try:
                        quote.total_value = round(float(quote.unit_price) * float(desk.rfq.quantity), 2)
                    except (ValueError, TypeError):
                        pass
            if desk.agreed_timeline_days:
                quote.production_days = desk.agreed_timeline_days
            if desk.agreed_sample_terms:
                quote.sample_offer = desk.agreed_sample_terms
            quote.save()

        # Announce agreement in desk thread
        LeadQualificationMessage.objects.create(
            desk=desk,
            sender=user_profile,
            sender_role=caller_role,
            message_type='shielded_note',
            content=(
                f"🤝 Counter Accepted! {user_profile.company_name} accepted the {agreement_desc}. "
                f"These terms are now mutually agreed. Either party can finalize and close the deal."
            ),
            data_payload={
                'counter_type': counter_type,
                'accepted_summary': desk.last_counter_summary,
                'agreed_price': desk.agreed_price,
                'currency': desk.agreed_currency,
                'incoterm': desk.agreed_incoterm,
                'agreed_timeline_days': desk.agreed_timeline_days,
                'agreed_sample_terms': desk.agreed_sample_terms,
                'agreed_payment_terms': desk.agreed_payment_terms,
                'agreed_compliance': desk.agreed_compliance,
            }
        )

        # Notify other party
        recipient = desk.buyer if caller_role == 'supplier' else desk.supplier
        Notification.objects.create(
            recipient=recipient,
            sender=user_profile,
            notification_type='counter_quote',
            title=f"Counter proposal accepted by {user_profile.company_name}!",
            message=f"{user_profile.company_name} accepted your proposed {agreement_desc} for '{desk.rfq.product_title}'.",
            link=f"/trade-desk?deskId={desk.id}"
        )

        return Response({
            'status': 'success',
            'detail': f'Counter {counter_type} accepted and mutually agreed.',
            'desk': LeadQualificationDeskSerializer(desk).data
        })

    @action(detail=True, methods=['post'])
    def decline_counter(self, request, pk=None):
        desk = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)

        is_buyer = desk.buyer == user_profile
        is_supplier = desk.supplier == user_profile
        if not request.user.is_staff and not is_buyer and not is_supplier:
            return Response({'error': 'Unauthorized.'}, status=status.HTTP_403_FORBIDDEN)

        caller_role = 'buyer' if is_buyer else ('supplier' if is_supplier else 'staff')

        if desk.counter_status != 'pending':
            return Response({'error': 'No pending counter-offer to decline.'}, status=status.HTTP_400_BAD_REQUEST)

        counter_summary = desk.last_counter_summary or f"proposal of {desk.last_counter_price or 'terms'}"
        is_withdrawing = (desk.last_counter_by == caller_role)
        desk.counter_status = 'declined'
        desk.save()

        # Announce decline or withdrawal in thread
        if is_withdrawing:
            content_msg = f"↩️ Counter proposal ({counter_summary}) was withdrawn by {user_profile.company_name}."
        else:
            content_msg = (
                f"❌ Counter proposal ({counter_summary}) was declined by {user_profile.company_name}. "
                f"Active confirmed terms remain unchanged."
            )

        LeadQualificationMessage.objects.create(
            desk=desk,
            sender=user_profile,
            sender_role=caller_role,
            message_type='shielded_note',
            content=content_msg,
            data_payload={'declined_summary': counter_summary, 'is_withdrawn': is_withdrawing}
        )

        recipient = desk.buyer if caller_role == 'supplier' else desk.supplier
        Notification.objects.create(
            recipient=recipient,
            sender=user_profile,
            notification_type='trade_desk',
            title=f"Counter proposal {'withdrawn' if is_withdrawing else 'declined'} by {user_profile.company_name}",
            message=f"{user_profile.company_name} {'withdrew' if is_withdrawing else 'declined'} the counter proposal ({counter_summary}) for '{desk.rfq.product_title}'.",
            link=f"/trade-desk?deskId={desk.id}"
        )

        return Response({
            'status': 'success',
            'detail': 'Counter proposal declined/withdrawn.',
            'desk': LeadQualificationDeskSerializer(desk).data
        })

    @action(detail=True, methods=['post'])
    def finalize_deal(self, request, pk=None):
        desk = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)

        is_buyer = desk.buyer == user_profile
        is_supplier = desk.supplier == user_profile
        if not request.user.is_staff and not is_buyer and not is_supplier:
            return Response({'error': 'Unauthorized to finalize this trade desk.'}, status=status.HTTP_403_FORBIDDEN)

        caller_role = 'buyer' if is_buyer else ('supplier' if is_supplier else 'staff')

        # Check for unaccepted counter-offer:
        # If the CALLER made a counter-offer that is still PENDING, they CANNOT unilaterally finalize their own counter!
        if desk.counter_status == 'pending' and desk.last_counter_by == caller_role:
            return Response({
                'error': f'You proposed a counter-price of {desk.last_counter_currency} {desk.last_counter_price}. '
                         f'You cannot finalize the deal until the other party accepts your counter-offer, or you decline/withdraw it.'
            }, status=status.HTTP_400_BAD_REQUEST)

        # If the CALLER is the RECIPIENT of a pending counter-offer, finalizing implies accepting the counter-offer!
        if desk.counter_status == 'pending' and desk.last_counter_by != caller_role and desk.last_counter_price:
            desk.agreed_price = desk.last_counter_price
            desk.agreed_currency = desk.last_counter_currency or desk.agreed_currency
            desk.agreed_incoterm = desk.last_counter_incoterm or desk.agreed_incoterm
            if desk.last_counter_timeline_days:
                desk.agreed_timeline_days = desk.last_counter_timeline_days
            desk.counter_status = 'accepted'

        # Ensure we have a valid agreed price: fallback to quote.unit_price if agreed_price is missing
        quote = desk.quote or desk.rfq.quotes.filter(supplier=desk.supplier).first()
        if not desk.agreed_price and quote:
            desk.agreed_price = quote.unit_price
            desk.agreed_currency = quote.currency
            desk.agreed_incoterm = quote.price_incoterm
            desk.agreed_timeline_days = quote.production_days

        desk.status = 'terms_agreed'
        desk.save()

        # 1. Update RFQ as fulfilled
        rfq = desk.rfq
        rfq.status = 'fulfilled'
        rfq.fulfilled_at = timezone.now()

        # 2. Update winning quote as accepted with verified mutually agreed closing price
        if quote:
            quote.status = 'accepted'
            if desk.agreed_price:
                quote.unit_price = desk.agreed_price
            if desk.agreed_currency:
                quote.currency = desk.agreed_currency
            if desk.agreed_incoterm:
                quote.price_incoterm = desk.agreed_incoterm
            if desk.agreed_timeline_days:
                quote.production_days = desk.agreed_timeline_days
            if desk.agreed_sample_terms:
                quote.sample_offer = desk.agreed_sample_terms
            if rfq.quantity and quote.unit_price is not None:
                try:
                    quote.total_value = round(float(quote.unit_price) * float(rfq.quantity), 2)
                except (ValueError, TypeError):
                    pass
            quote.save()
            rfq.closed_deal_quote = quote

        rfq.save(update_fields=['status', 'fulfilled_at', 'closed_deal_quote'])

        # 3. Reject other pending quotes on this requirement
        RFQQuote.objects.filter(rfq=rfq).exclude(id=quote.id if quote else None).filter(status='pending').update(status='rejected')

        # 4. Update supplier deals closed count
        supplier = desk.supplier
        supplier.deals_closed_count = (supplier.deals_closed_count or 0) + 1
        supplier.save(update_fields=['deals_closed_count'])

        # 5. System announcement in desk
        LeadQualificationMessage.objects.create(
            desk=desk,
            sender=None,
            sender_role='system',
            message_type='terms_agreed',
            content=(
                f"🎉 Mutual Trade Agreement Finalized! "
                f"Buyer ({desk.buyer.company_name}) and Supplier ({supplier.company_name}) have mutually qualified and closed the deal. "
                f"Closing terms: {desk.agreed_currency} {desk.agreed_price or 'Agreed'} ({desk.agreed_incoterm}), Delivery: {desk.agreed_timeline_days or 'Standard'} days. "
                f"The buyer can now rate this supplier with Trust Stars (1-5★)."
            ),
            data_payload={
                'final_price': desk.agreed_price,
                'currency': desk.agreed_currency,
                'incoterm': desk.agreed_incoterm,
                'timeline_days': desk.agreed_timeline_days,
            }
        )

        # 6. Unmask contact details & notify both parties
        buyer = desk.buyer
        buyer_name = buyer.company_name or 'The buyer'
        buyer_contacts = [f"{k}: {v}" for k, v in [
            ('Contact', buyer.contact_name), ('Phone', buyer.phone), ('WhatsApp', buyer.whatsapp), ('Email', buyer.email)
        ] if v]
        buyer_contact_str = " · ".join(buyer_contacts) if buyer_contacts else "Direct contact unmasked."

        supplier_contacts = [f"{k}: {v}" for k, v in [
            ('Contact', supplier.contact_name), ('Phone', supplier.phone), ('WhatsApp', supplier.whatsapp), ('Email', supplier.email)
        ] if v]
        supplier_contact_str = " · ".join(supplier_contacts) if supplier_contacts else "Direct contact unmasked."

        Notification.objects.create(
            recipient=supplier,
            sender=buyer,
            notification_type='quote_accepted',
            title=f"Deal Finalized with {buyer_name} at {desk.agreed_currency} {desk.agreed_price}!",
            message=f"Congratulations! Deal finalized for '{rfq.product_title}' at {desk.agreed_currency} {desk.agreed_price} ({desk.agreed_incoterm}). Buyer Contact: {buyer_contact_str}",
            link=f"/live-rfqs/{rfq.id}"
        )
        Notification.objects.create(
            recipient=buyer,
            sender=supplier,
            notification_type='quote_accepted',
            title=f"Deal Finalized with {supplier.company_name} at {desk.agreed_currency} {desk.agreed_price}!",
            message=f"Deal closed for '{rfq.product_title}' at {desk.agreed_currency} {desk.agreed_price} ({desk.agreed_incoterm}). Exporter Contact: {supplier_contact_str}. Please leave a star rating.",
            link=f"/my-needs/{rfq.id}"
        )

        # 7. Notify other suppliers who quoted on this RFQ
        other_quotes = RFQQuote.objects.filter(rfq=rfq, status='rejected').select_related('supplier')
        for oq in other_quotes:
            if oq.supplier and oq.supplier != supplier:
                Notification.objects.create(
                    recipient=oq.supplier,
                    sender=buyer,
                    notification_type='general',
                    title=f"Deal Closed for '{rfq.product_title}'",
                    message=f"The buyer closed the deal for '{rfq.product_title}' at {desk.agreed_currency} {desk.agreed_price} ({desk.agreed_incoterm}).",
                    link=f"/live-rfqs/{rfq.id}"
                )

        return Response({
            'status': 'success',
            'detail': 'Trade terms finalized and deal recorded successfully.',
            'desk': LeadQualificationDeskSerializer(desk).data
        })

    @action(detail=True, methods=['post'])
    def submit_review(self, request, pk=None):
        desk = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile or desk.buyer != user_profile:
            return Response({'error': 'Only the buyer can submit a review for this deal.'}, status=status.HTTP_403_FORBIDDEN)

        rating = request.data.get('rating', 5)
        try:
            rating = max(1, min(5, int(rating)))
        except (ValueError, TypeError):
            rating = 5

        review_title = str(request.data.get('review_title', '')).strip()
        review_text = str(request.data.get('review_text', '')).strip()

        review = SupplierReview.objects.create(
            supplier=desk.supplier,
            buyer=user_profile,
            rfq=desk.rfq,
            desk=desk,
            rating=rating,
            review_title=review_title,
            review_text=review_text
        )

        # Recalculate supplier rating average
        supplier = desk.supplier
        reviews = SupplierReview.objects.filter(supplier=supplier)
        count = reviews.count()
        avg_rating = reviews.aggregate(Avg('rating'))['rating__avg'] or 5.0
        supplier.rating_count = count
        supplier.rating_average = round(float(avg_rating), 1)
        supplier.save(update_fields=['rating_count', 'rating_average'])

        # Notify supplier of deal review
        buyer_name = user_profile.company_name or user_profile.full_name or 'A verified buyer'
        review_summary = f': "{review_title}"' if review_title else '.'
        Notification.objects.create(
            recipient=supplier,
            sender=user_profile,
            notification_type='supplier_review',
            title=f'⭐ New {rating}-Star Deal Rating from {buyer_name}!',
            message=f'{buyer_name} finalized a deal and rated your company {rating} stars{review_summary} Your Trust Score has been updated.',
            link=f'/trade-desk?deskId={desk.id}'
        )

        return Response({
            'status': 'success',
            'detail': f'Thank you for rating {supplier.company_name} with {rating} stars!',
            'supplier_rating': {
                'rating_average': supplier.rating_average,
                'rating_count': supplier.rating_count,
            },
            'review': SupplierReviewSerializer(review).data
        })


class SupplierReviewViewSet(viewsets.ModelViewSet):
    queryset = SupplierReview.objects.all().order_by('-created_at')
    serializer_class = SupplierReviewSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        supplier_id = self.request.query_params.get('supplier_id')
        if supplier_id and is_valid_uuid(supplier_id):
            qs = qs.filter(supplier_id=supplier_id)
        return qs

    def perform_create(self, serializer):
        user_profile = getattr(self.request.user, 'profile', None)
        if not user_profile:
            raise exceptions.PermissionDenied('User profile required to submit a review.')

        supplier_id = self.request.data.get('supplier_id') or self.request.data.get('supplier')
        if not supplier_id:
            raise exceptions.ValidationError({'supplier': 'Supplier is required.'})

        try:
            supplier = Profile.objects.get(id=supplier_id)
        except Profile.DoesNotExist:
            raise exceptions.ValidationError({'supplier': 'Supplier not found.'})

        if supplier.id == user_profile.id:
            raise exceptions.ValidationError({'detail': 'You cannot submit a review for your own profile.'})

        rating = self.request.data.get('rating', 5)
        try:
            rating = max(1, min(5, int(rating)))
        except (ValueError, TypeError):
            rating = 5

        review = serializer.save(
            buyer=user_profile,
            supplier=supplier,
            rating=rating
        )

        # Recalculate supplier rating average
        reviews = SupplierReview.objects.filter(supplier=supplier)
        count = reviews.count()
        avg_rating = reviews.aggregate(Avg('rating'))['rating__avg'] or 5.0
        supplier.rating_count = count
        supplier.rating_average = round(float(avg_rating), 1)
        supplier.save(update_fields=['rating_count', 'rating_average'])

        # Notify supplier of new review
        buyer_name = user_profile.company_name or user_profile.full_name or 'A verified buyer'
        review_title = review.review_title
        review_summary = f': "{review_title}"' if review_title else '.'
        Notification.objects.create(
            recipient=supplier,
            sender=user_profile,
            notification_type='supplier_review',
            title=f'⭐ New {rating}-Star Rating from {buyer_name}!',
            message=f'{buyer_name} just rated your company {rating} stars{review_summary} Your Trust Score and product catalog profile have been updated.',
            link=f'/suppliers/{supplier.id}'
        )
        return review


class AdminMetricsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        total_buyers = Profile.objects.filter(role='buyer').count()
        total_suppliers = Profile.objects.filter(role='supplier').count()
        gold_suppliers = Profile.objects.filter(role='supplier', verification_tier='gold').count()

        total_rfqs = RFQRequest.objects.count()
        active_rfqs = RFQRequest.objects.filter(status='open').count()
        closed_deals = RFQRequest.objects.filter(status__in=['fulfilled', 'fulfillment']).count()

        total_quotes = RFQQuote.objects.count()
        accepted_quotes = RFQQuote.objects.filter(status='accepted').count()
        total_unlocks = RFQUnlock.objects.count()
        total_desks = LeadQualificationDesk.objects.count()
        agreed_desks = LeadQualificationDesk.objects.filter(status='terms_agreed').count()

        # Conversion rate
        conversion_rate = round((closed_deals / total_rfqs * 100), 1) if total_rfqs > 0 else 0.0

        # Average platform star rating
        avg_platform_rating = SupplierReview.objects.aggregate(Avg('rating'))['rating__avg']
        avg_rating = round(float(avg_platform_rating), 1) if avg_platform_rating else 5.0
        total_reviews = SupplierReview.objects.count()

        # Recent closed deals
        recent_deals = RFQRequest.objects.filter(status__in=['fulfilled', 'fulfillment']).order_by('-fulfilled_at')[:8]
        deals_list = []
        for d in recent_deals:
            quote = d.closed_deal_quote or d.quotes.filter(status='accepted').first()
            deals_list.append({
                'id': str(d.id),
                'product_title': d.product_title,
                'industry_category': d.industry_category,
                'quantity': f"{d.quantity} {d.unit}",
                'buyer_name': d.buyer.company_name if d.buyer else 'Buyer',
                'buyer_country': d.buyer.country if d.buyer else 'GCC/Africa',
                'supplier_name': quote.supplier.company_name if (quote and quote.supplier) else 'Verified Supplier',
                'supplier_rating': quote.supplier.rating_average if (quote and quote.supplier) else 5.0,
                'price': f"{quote.currency} {quote.unit_price}" if quote else 'Agreed',
                'fulfilled_at': d.fulfilled_at or d.created_at,
            })

        # Recent active negotiations / lead desks
        recent_desks = LeadQualificationDesk.objects.order_by('-updated_at')[:8]
        desks_list = []
        for lk in recent_desks:
            desks_list.append({
                'id': str(lk.id),
                'rfq_id': str(lk.rfq.id),
                'rfq_title': lk.rfq.product_title,
                'buyer_name': lk.buyer.company_name if lk.buyer else 'Buyer',
                'supplier_name': lk.supplier.company_name if lk.supplier else 'Supplier',
                'status': lk.status,
                'agreed_price': f"{lk.agreed_currency} {lk.agreed_price}" if lk.agreed_price else None,
                'messages_count': lk.messages.count(),
                'updated_at': lk.updated_at,
            })

        return Response({
            'metrics': {
                'total_buyers': total_buyers,
                'total_suppliers': total_suppliers,
                'gold_suppliers': gold_suppliers,
                'total_rfqs': total_rfqs,
                'active_rfqs': active_rfqs,
                'closed_deals': closed_deals,
                'total_quotes': total_quotes,
                'accepted_quotes': accepted_quotes,
                'total_unlocks': total_unlocks,
                'active_lead_desks': total_desks,
                'agreed_desks': agreed_desks,
                'conversion_rate_percent': conversion_rate,
                'avg_platform_rating': avg_rating,
                'total_reviews': total_reviews,
            },
            'recent_deals': deals_list,
            'recent_lead_desks': desks_list
        })


class AdminRecordDealView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        rfq_id = request.data.get('rfq_id')
        supplier_id = request.data.get('supplier_id')
        deal_price = request.data.get('deal_price')
        currency = request.data.get('currency', 'USD')
        rating = request.data.get('rating', 5)
        admin_notes = request.data.get('notes', 'Admin manual verification of offline deal.')

        if not rfq_id or not is_valid_uuid(rfq_id):
            return Response({'error': 'Valid rfq_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        rfq = RFQRequest.objects.filter(id=rfq_id).first()
        if not rfq:
            return Response({'error': 'RFQ requirement not found.'}, status=status.HTTP_404_NOT_FOUND)

        supplier = None
        if supplier_id and is_valid_uuid(supplier_id):
            supplier = Profile.objects.filter(id=supplier_id).first()

        quote = None
        if supplier:
            quote = RFQQuote.objects.filter(rfq=rfq, supplier=supplier).first()
            if not quote:
                quote = RFQQuote.objects.create(
                    rfq=rfq,
                    supplier=supplier,
                    unit_price=float(deal_price) if deal_price else (rfq.target_price or 0.0),
                    currency=currency,
                    status='accepted',
                    notes=admin_notes
                )
            else:
                quote.status = 'accepted'
                if deal_price:
                    quote.unit_price = float(deal_price)
                quote.save()

        # Mark RFQ as fulfilled
        rfq.status = 'fulfilled'
        rfq.fulfilled_at = timezone.now()
        if quote:
            rfq.closed_deal_quote = quote
        rfq.save()

        # Update supplier score
        if supplier:
            supplier.deals_closed_count = (supplier.deals_closed_count or 0) + 1
            if rating:
                SupplierReview.objects.create(
                    supplier=supplier,
                    buyer=rfq.buyer,
                    rfq=rfq,
                    rating=int(rating),
                    review_title="Verified Deal Completion",
                    review_text=admin_notes
                )
                reviews = SupplierReview.objects.filter(supplier=supplier)
                avg_rating = reviews.aggregate(Avg('rating'))['rating__avg'] or 5.0
                supplier.rating_count = reviews.count()
                supplier.rating_average = round(float(avg_rating), 1)
                supplier.save(update_fields=['deals_closed_count', 'rating_count', 'rating_average'])
                Notification.objects.create(
                    recipient=supplier,
                    sender=rfq.buyer,
                    notification_type='supplier_review',
                    title=f'⭐ Verified {rating}-Star Deal Rating Recorded!',
                    message=f"Admin recorded a verified {rating}-star deal completion for '{rfq.product_title}'. Your Trust Score has been updated.",
                    link=f'/suppliers/{supplier.id}'
                )
            else:
                supplier.save(update_fields=['deals_closed_count'])

        return Response({
            'status': 'success',
            'detail': f"Deal for '{rfq.product_title}' successfully recorded as closed by Admin.",
            'rfq_id': str(rfq.id),
        })


import hmac
import hashlib
from datetime import timedelta
from django.utils import timezone
from django.conf import settings
import razorpay
from .models import PaymentTransaction


def _resolve_plan_and_amount(plan, rfq_id=None):
    """Resolve normalized plan key, optional RFQRequest, and amount in paise."""
    rfq_obj = None
    if plan == 'single':
        if rfq_id:
            try:
                rfq_obj = RFQRequest.objects.get(id=rfq_id)
            except (RFQRequest.DoesNotExist, Exception):
                rfq_obj = None
        return 'single', rfq_obj, 99900  # Rs 999 in paise
    return 'annual', None, 999900  # Rs 9,999 in paise


def _activate_payment_plan(user_profile, plan, rfq_obj=None):
    """Activate Pro Annual subscription or Single Lead unlock/credit for a profile."""
    if plan == 'annual':
        user_profile.is_subscribed = True
        user_profile.subscription_plan = 'annual'
        user_profile.subscription_expires_at = timezone.now() + timedelta(days=365)
        user_profile.verification_tier = 'gold'
        user_profile.save(update_fields=['is_subscribed', 'subscription_plan', 'subscription_expires_at', 'verification_tier'])

        Notification.objects.create(
            recipient=user_profile,
            notification_type='system',
            title='Pro Annual Plan & Gold Shield Activated!',
            message="Your annual subscription payment via Razorpay has been verified. You now enjoy priority placement, direct access to all trade opportunities, and Gold Shield status.",
            link='/workspace'
        )
        return {
            'status': 'success',
            'plan': 'annual',
            'message': 'Pro Annual Subscription activated with Gold Shield status!'
        }

    if plan == 'single':
        user_profile.is_subscribed = False
        user_profile.subscription_plan = 'single'

        if rfq_obj is not None:
            RFQUnlock.objects.get_or_create(rfq=rfq_obj, supplier=user_profile)
            user_profile.save(update_fields=['is_subscribed', 'subscription_plan'])
            Notification.objects.create(
                recipient=user_profile,
                notification_type='system',
                title='Buy Lead Unlocked (1 Lead)',
                message=f"Payment verified for '{rfq_obj.product_title}'. You can now review specifications and submit your quotation for this requirement.",
                link=f"/live-rfqs/{rfq_obj.id}"
            )
            return {
                'status': 'success',
                'plan': 'single',
                'rfq_id': str(rfq_obj.id),
                'message': f"Single buy lead for '{rfq_obj.product_title}' unlocked successfully!"
            }

        user_profile.single_lead_credits = (user_profile.single_lead_credits or 0) + 1
        user_profile.save(update_fields=['single_lead_credits', 'is_subscribed', 'subscription_plan'])
        Notification.objects.create(
            recipient=user_profile,
            notification_type='system',
            title='Single Lead Pass (1 Quote Available)',
            message="Your single lead pass is active. You can unlock and submit 1 quote to any live requirement of your choice.",
            link="/live-rfqs"
        )
        return {
            'status': 'success',
            'plan': 'single',
            'single_lead_credits': user_profile.single_lead_credits,
            'message': 'Single lead pass credited! You can unlock and quote on 1 requirement of your choice.'
        }

    return {
        'status': 'success',
        'plan': plan,
        'message': 'Payment verified successfully.'
    }


class CreatePaymentOrderView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'User profile not found'}, status=status.HTTP_400_BAD_REQUEST)

        plan, rfq_obj, amount = _resolve_plan_and_amount(
            request.data.get('plan', 'annual'),
            request.data.get('rfq_id'),
        )

        key_id = getattr(settings, 'RAZORPAY_KEY_ID', 'rzp_test_5173DemoMockKey')
        key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', 'test_secret_mock_key_demo')

        order_id = None
        # Try real Razorpay order creation if not using default placeholder
        if key_id and not key_id.startswith('rzp_test_5173Demo'):
            try:
                client = razorpay.Client(auth=(key_id, key_secret))
                order_payload = {
                    'amount': amount,
                    'currency': 'INR',
                    'receipt': f"aaba_{uuid.uuid4().hex[:10]}",
                    'payment_capture': 1,
                    'notes': {
                        'user_id': str(user_profile.id),
                        'email': user_profile.email,
                        'plan': plan,
                        'rfq_id': str(rfq_obj.id) if rfq_obj else '',
                    }
                }
                rp_order = client.order.create(data=order_payload)
                order_id = rp_order.get('id')
            except Exception as e:
                # Log or fallback if network/credentials issue
                pass

        if not order_id:
            # Generate deterministic mock order ID for sandbox / testing
            order_id = f"order_mock_{uuid.uuid4().hex[:14]}"

        # Record transaction
        PaymentTransaction.objects.create(
            user=user_profile,
            plan=plan,
            rfq=rfq_obj,
            amount=amount,
            currency='INR',
            razorpay_order_id=order_id,
            status='created'
        )

        return Response({
            'order_id': order_id,
            'amount': amount,
            'currency': 'INR',
            'key_id': key_id,
            'plan': plan,
            'rfq_id': str(rfq_obj.id) if rfq_obj else None,
            'company_name': user_profile.company_name or 'AABA Business Member',
            'contact_email': user_profile.email,
            'contact_phone': user_profile.phone or '',
        }, status=status.HTTP_201_CREATED)


class VerifyPaymentView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'User profile not found'}, status=status.HTTP_400_BAD_REQUEST)

        order_id = request.data.get('razorpay_order_id')
        payment_id = request.data.get('razorpay_payment_id') or f"pay_mock_{uuid.uuid4().hex[:12]}"
        signature = request.data.get('razorpay_signature') or ''
        plan = request.data.get('plan', 'annual')
        rfq_id = request.data.get('rfq_id')

        if not order_id:
            return Response({'error': 'razorpay_order_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        key_id = getattr(settings, 'RAZORPAY_KEY_ID', 'rzp_test_5173DemoMockKey')
        key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', 'test_secret_mock_key_demo')

        # Verify signature if live/real Razorpay order
        is_mock_order = order_id.startswith('order_mock_') or key_id.startswith('rzp_test_5173Demo')

        if not is_mock_order:
            try:
                client = razorpay.Client(auth=(key_id, key_secret))
                client.utility.verify_payment_signature({
                    'razorpay_order_id': order_id,
                    'razorpay_payment_id': payment_id,
                    'razorpay_signature': signature
                })
            except Exception as e:
                # Fallback HMAC check
                msg = f"{order_id}|{payment_id}".encode('utf-8')
                expected = hmac.new(key_secret.encode('utf-8'), msg, hashlib.sha256).hexdigest()
                if not hmac.compare_digest(expected, signature):
                    return Response({'error': f'Invalid payment signature: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)

        # Update transaction
        txn = PaymentTransaction.objects.filter(razorpay_order_id=order_id).first()
        if txn:
            txn.status = 'paid'
            txn.razorpay_payment_id = payment_id
            txn.razorpay_signature = signature
            txn.save(update_fields=['status', 'razorpay_payment_id', 'razorpay_signature', 'updated_at'])
            plan = txn.plan
            if txn.rfq:
                rfq_id = str(txn.rfq.id)

        # Apply membership or lead unlock
        rfq_obj = txn.rfq if txn else None
        if plan == 'single' and rfq_obj is None and rfq_id:
            try:
                rfq_obj = RFQRequest.objects.get(id=rfq_id)
            except (RFQRequest.DoesNotExist, Exception):
                rfq_obj = None

        return Response(_activate_payment_plan(user_profile, plan, rfq_obj=rfq_obj))


class CreatePaymentLinkView(APIView):
    """
    Create a Razorpay Payment Link and have Razorpay send it via SMS & Email
    for IndiaMART-style B2B invoicing / mobile compliance.
    """
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        user_profile = getattr(request.user, 'profile', None)
        if not user_profile:
            return Response({'error': 'User profile not found'}, status=status.HTTP_400_BAD_REQUEST)

        plan, rfq_obj, amount = _resolve_plan_and_amount(
            request.data.get('plan', 'annual'),
            request.data.get('rfq_id'),
        )

        key_id = getattr(settings, 'RAZORPAY_KEY_ID', 'rzp_test_5173DemoMockKey')
        key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', 'test_secret_mock_key_demo')

        description = (
            'AABA Pro Annual Subscription (1 Year + Gold Shield)'
            if plan == 'annual'
            else f"AABA Single Buy Lead Pass ({rfq_obj.product_title if rfq_obj else 'Requirement'})"
        )

        is_mock = not key_id or key_id.startswith('rzp_test_5173Demo')
        plink_id = None
        short_url = None

        if not is_mock:
            try:
                client = razorpay.Client(auth=(key_id, key_secret))
                customer = {
                    'name': (user_profile.company_name or getattr(user_profile, 'contact_person', '') or 'AABA Business Member')[:100],
                }
                if user_profile.email:
                    customer['email'] = user_profile.email
                if user_profile.phone:
                    customer['contact'] = user_profile.phone

                link_payload = {
                    'amount': amount,
                    'currency': 'INR',
                    'accept_partial': False,
                    'reference_id': f"aaba_pl_{uuid.uuid4().hex[:12]}",
                    'description': description[:255],
                    'customer': customer,
                    'notify': {
                        'sms': bool(user_profile.phone),
                        'email': bool(user_profile.email),
                    },
                    'reminder_enable': True,
                    'notes': {
                        'user_id': str(user_profile.id),
                        'email': user_profile.email or '',
                        'plan': plan,
                        'rfq_id': str(rfq_obj.id) if rfq_obj else '',
                    },
                }
                rp_link = client.payment_link.create(data=link_payload)
                plink_id = rp_link.get('id')
                short_url = rp_link.get('short_url')
            except Exception as e:
                return Response(
                    {'error': f'Failed to create Razorpay payment link: {str(e)}'},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

        if not plink_id:
            plink_id = f"plink_mock_{uuid.uuid4().hex[:12]}"
            short_url = f"https://rzp.io/i/{plink_id}"

        PaymentTransaction.objects.create(
            user=user_profile,
            plan=plan,
            rfq=rfq_obj,
            amount=amount,
            currency='INR',
            razorpay_order_id=plink_id,
            status='created',
        )

        return Response({
            'payment_link_id': plink_id,
            'short_url': short_url,
            'amount': amount,
            'currency': 'INR',
            'plan': plan,
            'rfq_id': str(rfq_obj.id) if rfq_obj else None,
            'sent_to_email': user_profile.email or '',
            'sent_to_phone': user_profile.phone or '',
            'is_mock': is_mock,
            'message': 'Payment link sent to your registered email and mobile number.',
        }, status=status.HTTP_201_CREATED)


class RazorpayWebhookView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        webhook_secret = getattr(settings, 'RAZORPAY_WEBHOOK_SECRET', '')
        webhook_signature = request.headers.get('X-Razorpay-Signature', '')

        # Verify signature if webhook secret is configured
        if webhook_secret:
            try:
                client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
                client.utility.verify_webhook_signature(
                    request.body.decode('utf-8'),
                    webhook_signature,
                    webhook_secret
                )
            except Exception as e:
                return Response({'error': f'Invalid webhook signature: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)

        event_payload = request.data
        event_type = event_payload.get('event')
        payload_data = event_payload.get('payload', {})

        if event_type in ['order.paid', 'payment.captured']:
            payment_entity = payload_data.get('payment', {}).get('entity', {})
            order_id = payment_entity.get('order_id')
            payment_id = payment_entity.get('id')

            if order_id:
                txn = PaymentTransaction.objects.filter(razorpay_order_id=order_id).first()
                if txn and txn.status != 'paid':
                    txn.status = 'paid'
                    if payment_id:
                        txn.razorpay_payment_id = payment_id
                    txn.save(update_fields=['status', 'razorpay_payment_id', 'updated_at'])
                    _activate_payment_plan(txn.user, txn.plan, rfq_obj=txn.rfq)

        elif event_type == 'payment_link.paid':
            plink_entity = payload_data.get('payment_link', {}).get('entity', {})
            payment_entity = payload_data.get('payment', {}).get('entity', {})
            plink_id = plink_entity.get('id')
            payment_id = payment_entity.get('id')

            if plink_id:
                txn = PaymentTransaction.objects.filter(razorpay_order_id=plink_id).first()
                if txn and txn.status != 'paid':
                    txn.status = 'paid'
                    if payment_id:
                        txn.razorpay_payment_id = payment_id
                    txn.save(update_fields=['status', 'razorpay_payment_id', 'updated_at'])
                    _activate_payment_plan(txn.user, txn.plan, rfq_obj=txn.rfq)

        return Response({'status': 'ok'}, status=status.HTTP_200_OK)


import os
from django.conf import settings
from django.http import FileResponse, Http404

def download_apk(request):
    variant = request.GET.get('variant', 'release')
    release_path = os.path.abspath(os.path.join(settings.BASE_DIR, '..', 'frontend', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'))
    debug_path = os.path.abspath(os.path.join(settings.BASE_DIR, '..', 'frontend', 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'))
    
    if variant == 'debug' and os.path.exists(debug_path):
        apk_path = debug_path
    elif os.path.exists(release_path):
        apk_path = release_path
    elif os.path.exists(debug_path):
        apk_path = debug_path
    else:
        raise Http404("APK not found")

    response = FileResponse(open(apk_path, 'rb'), content_type='application/vnd.android.package-archive')
    response['Content-Disposition'] = 'attachment; filename="aaba-trade.apk"'
    response['Content-Length'] = os.path.getsize(apk_path)
    return response
