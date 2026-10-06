import uuid
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from apps.accounts.models import Profile
from apps.trade.models import (
    RFQRequest, RFQQuote, TradeOrder, OrderMilestone,
    OrderDocument, PaymentTracking, KnowledgeArticle, ArabOpportunity, SupplierCatalog
)

class Command(BaseCommand):
    help = 'Seed initial data for AABA trade platform'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding initial data...')

        # Buyers
        buyer1, _ = Profile.objects.get_or_create(
            id=uuid.UUID('11111111-1111-1111-1111-111111111101'),
            defaults={
                'role': 'buyer',
                'company_name': 'Al-Mansoor Trading LLC',
                'contact_name': 'Khalid Al-Mansoor',
                'country': 'UAE',
                'city': 'Dubai',
                'verification_tier': 'verified',
                'industry_categories': ['Construction', 'Ceramics'],
                'destination_ports': ['Jebel Ali'],
                'about': 'Leading building-materials importer serving the Emirates.'
            }
        )

        buyer2, _ = Profile.objects.get_or_create(
            id=uuid.UUID('11111111-1111-1111-1111-111111111102'),
            defaults={
                'role': 'buyer',
                'company_name': 'Al-Futtaim Construction',
                'contact_name': 'Faisal Al-Harbi',
                'country': 'Saudi Arabia',
                'city': 'Riyadh',
                'verification_tier': 'gold',
                'industry_categories': ['Construction', 'Steel'],
                'certifications': ['SASO Saber'],
                'destination_ports': ['Dammam', 'Jeddah'],
                'about': 'Turnkey contractor sourcing certified materials for GCC megaprojects.'
            }
        )

        buyer3, _ = Profile.objects.get_or_create(
            id=uuid.UUID('11111111-1111-1111-1111-111111111103'),
            defaults={
                'role': 'buyer',
                'company_name': 'AfriFoods Kenya Ltd',
                'contact_name': 'Amina Odhiambo',
                'country': 'Kenya',
                'city': 'Mombasa',
                'verification_tier': 'verified',
                'industry_categories': ['Agriculture', 'Spices'],
                'destination_ports': ['Mombasa'],
                'about': 'Wholesale distributor supplying East African supermarkets.'
            }
        )

        # Suppliers
        sup1, _ = Profile.objects.get_or_create(
            id=uuid.UUID('11111111-1111-1111-1111-111111111201'),
            defaults={
                'role': 'supplier',
                'company_name': 'Morbi Ceramics Export Consortium',
                'contact_name': 'Rajesh Patel',
                'country': 'India',
                'city': 'Morbi, Gujarat',
                'verification_tier': 'gold',
                'is_subscribed': True,
                'subscription_plan': 'monthly',
                'industry_categories': ['Ceramics', 'Building Materials'],
                'certifications': ['ISO 9001', 'CE', 'SASO Saber'],
                'export_ports': ['Mundra', 'Kandla'],
                'destination_ports': ['Jebel Ali', 'Dammam', 'Mombasa'],
                'about': 'Consortium of 18 tile factories producing vitrified, glazed and ceramic tiles with 350+ container monthly capacity.'
            }
        )

        sup2, _ = Profile.objects.get_or_create(
            id=uuid.UUID('11111111-1111-1111-1111-111111111202'),
            defaults={
                'role': 'supplier',
                'company_name': 'Apex Engineering Components',
                'contact_name': 'Sunil Deshmukh',
                'country': 'India',
                'city': 'Pune, Maharashtra',
                'verification_tier': 'verified',
                'industry_categories': ['Engineering', 'Automotive', 'Castings'],
                'certifications': ['IATF 16949', 'ISO 14001'],
                'export_ports': ['Nhava Sheva (JNPT)'],
                'destination_ports': ['Jebel Ali', 'Durban', 'Alexandria'],
                'about': 'Precision machined ductile iron castings and CNC forged parts for OEM and aftermarket buyers.'
            }
        )

        sup3, _ = Profile.objects.get_or_create(
            id=uuid.UUID('11111111-1111-1111-1111-111111111203'),
            defaults={
                'role': 'supplier',
                'company_name': 'Malabar Spices & Agro Foods',
                'contact_name': 'George Mathew',
                'country': 'India',
                'city': 'Cochin, Kerala',
                'verification_tier': 'gold',
                'industry_categories': ['Agriculture', 'Spices'],
                'certifications': ['Spices Board India', 'US FDA', 'BRCGS'],
                'export_ports': ['Cochin', 'Tuticorin'],
                'destination_ports': ['Jebel Ali', 'Mombasa', 'Salalah'],
                'about': 'Processor and exporter of bold green cardamom, black pepper (Tellicherry TGSEB) and dry ginger.'
            }
        )

        sup4, _ = Profile.objects.get_or_create(
            id=uuid.UUID('11111111-1111-1111-1111-111111111204'),
            defaults={
                'role': 'supplier',
                'company_name': 'Telco Jari Electronics Pvt Ltd',
                'contact_name': 'Jari Kapoor',
                'country': 'India',
                'city': 'Bengaluru, Karnataka',
                'verification_tier': 'gold',
                'is_subscribed': True,
                'subscription_plan': 'monthly',
                'industry_categories': ['Electronics', 'Telecom', 'Components'],
                'certifications': ['ISO 9001', 'CE', 'RoHS', 'BIS'],
                'export_ports': ['Nhava Sheva (JNPT)', 'Kochi'],
                'destination_ports': ['Jebel Ali', 'Dammam', 'Nairobi', 'Mombasa'],
                'about': 'India-based telecom components and electronics exporter. Supplying PCBs, RF modules, switching equipment and fibre optic accessories to telcos and ISPs across the GCC and East Africa.'
            }
        )
        # Ensure Telco Jari always stays premium in reseed runs
        Profile.objects.filter(id=uuid.UUID('11111111-1111-1111-1111-111111111204')).update(
            is_subscribed=True, subscription_plan='monthly', verification_tier='gold'
        )
        Profile.objects.filter(company_name__icontains='telco jari').update(
            is_subscribed=True, subscription_plan='monthly', verification_tier='gold'
        )

        # Knowledge Articles
        articles = [
            (
                'SASO Saber: Step-by-step certification for Saudi shipments',
                'Compliance',
                'Saudi Arabia',
                'Product Certificate and Shipment Certificate explained for Indian exporters.',
                'Register on the Saber platform, obtain the Product Certificate (PC) from an approved conformity body, then request a Shipment Certificate (SC) for each consignment before the goods arrive at a Saudi port. Without an SC the container is held at customs and demurrage begins immediately.'
            ),
            (
                'India-UAE CEPA: Claiming 0% duty correctly',
                'Trade Agreements',
                'UAE',
                'How to use the CEPA Certificate of Origin to remove import duty.',
                'Under the India-UAE CEPA, most tariff lines move to 0% duty when accompanied by a CEPA-specific Certificate of Origin issued through the DGFT CoO portal. Product-specific rules of origin and the 35% value-addition threshold must be documented in the cost sheet.'
            ),
            (
                'Kenya PVOC pre-export inspection guidelines',
                'Compliance',
                'Kenya',
                'CoC requirements from SGS / Intertek / Bureau Veritas.',
                'Shipments to Kenya valued over $5,000 FOB require a Certificate of Conformity (CoC) under the PVoC programme prior to vessel departure. Sourcing CoC after arrival is subject to a 15% penalty CIF plus testing costs.'
            ),
            (
                'ICEGATE e-BRC filing & closure checklist for Indian banks',
                'Banking',
                'India',
                'How to ensure export proceeds match your shipping bill for GST refund and RoDTEP.',
                'With the transition to electronic Bank Realisation Certificates via the ICEGATE RBI EDPMS integration, exporters must ensure AD code matches the shipping bill and inward remittances carry matching IRM numbers.'
            ),
        ]
        for title, cat, reg, summary, body in articles:
            KnowledgeArticle.objects.get_or_create(
                title=title,
                defaults={'category': cat, 'region': reg, 'summary': summary, 'body': body}
            )

        # Opportunities
        opps = [
            (
                'Supply of ceramic wall & floor tiles for housing project',
                'Saudi Ministry of Housing',
                'Saudi Arabia',
                'Construction',
                4200000,
                '2026-11-15',
                'Phase 3 residential towers in Riyadh. SASO Saber certification mandatory.'
            ),
            (
                'Annual spice supply for hospitality group',
                'Jumeirah Group Procurement',
                'UAE',
                'Food & Beverage',
                850000,
                '2026-10-30',
                'Rate contract for pepper, turmeric, cardamom across 14 properties.'
            ),
            (
                'Precision machining components tender',
                'Egyptian Railway Authority',
                'Egypt',
                'Engineering',
                1950000,
                '2026-12-01',
                'Cast ductile iron axle boxes and forged links. Bid bond required.'
            ),
            (
                'Commercial building electrical conduits & fittings',
                'Emaar Properties PJSC',
                'UAE',
                'Electrical',
                620000,
                '2026-10-20',
                'Immediate delivery for downtown commercial tower. CE/UL certified.'
            ),
        ]
        for title, buyer, country, sector, val, deadline, desc in opps:
            ArabOpportunity.objects.get_or_create(
                title=title,
                defaults={
                    'buyer_entity': buyer,
                    'country': country,
                    'sector': sector,
                    'value_usd': val,
                    'deadline': deadline,
                    'description': desc
                }
            )

        # RFQ Requests
        rfq1, _ = RFQRequest.objects.get_or_create(
            id=uuid.UUID('22222222-2222-2222-2222-222222222201'),
            defaults={
                'buyer': buyer1,
                'product_title': 'Glazed Porcelain Floor Tiles 600x600',
                'product_description': 'Tower fit-out, 12 containers phased over 90 days.',
                'hs_code': '690721',
                'industry_category': 'Ceramics',
                'quantity': 12,
                'unit': 'Container',
                'quality_specs': 'Water absorption <0.5%, shade variation V2',
                'incoterm': 'CIF',
                'destination_port': 'Jebel Ali',
                'destination_country': 'UAE',
                'target_price': 4.20,
                'status': 'open'
            }
        )

        rfq2, _ = RFQRequest.objects.get_or_create(
            id=uuid.UUID('22222222-2222-2222-2222-222222222202'),
            defaults={
                'buyer': buyer2,
                'product_title': 'Double Charge Vitrified Tiles 800x800',
                'product_description': 'SASO Saber certificate mandatory for customs clearance.',
                'hs_code': '690722',
                'industry_category': 'Ceramics',
                'quantity': 20,
                'unit': 'Container',
                'quality_specs': 'Thickness 15mm, PEI IV',
                'incoterm': 'CIF',
                'destination_port': 'Dammam',
                'destination_country': 'Saudi Arabia',
                'target_price': 5.90,
                'status': 'open'
            }
        )

        # Quotes
        RFQQuote.objects.get_or_create(
            id=uuid.UUID('33333333-3333-3333-3333-333333333301'),
            defaults={
                'rfq': rfq1,
                'supplier': sup1,
                'unit_price': 4.28,
                'price_incoterm': 'CIF',
                'total_value': 51360,
                'port_of_loading': 'Mundra',
                'production_days': 21,
                'sample_offer': 'Free sample, buyer pays courier',
                'notes': 'Includes sea freight to Jebel Ali and COO.',
                'status': 'pending'
            }
        )

        # Trade Order
        order1, _ = TradeOrder.objects.get_or_create(
            id=uuid.UUID('44444444-4444-4444-4444-444444444401'),
            defaults={
                'order_number': 'AABA-20260912-0071',
                'buyer': buyer1,
                'supplier': sup1,
                'product_title': 'Glazed Porcelain Floor Tiles 600x600',
                'status': 'on_board',
                'container_number': 'MSCU7741209',
                'port_of_loading': 'Mundra',
                'destination_port': 'Jebel Ali',
                'total_value': 51360
            }
        )

        milestones = [
            (1, 'Contract Signed', True),
            (2, 'Production Completed', True),
            (3, 'Quality Inspection Passed', True),
            (4, 'Goods Loaded On Board (B/L Issued)', True),
            (5, 'Port Clearance & Delivery', False),
        ]
        for seq, title, comp in milestones:
            OrderMilestone.objects.get_or_create(
                order=order1,
                sequence=seq,
                defaults={'title': title, 'completed': comp}
            )

        OrderDocument.objects.get_or_create(
            order=order1,
            doc_type='Proforma Invoice',
            defaults={'file_name': 'PI-AABA-0071.pdf', 'file_url': None, 'uploaded_by': sup1}
        )
        OrderDocument.objects.get_or_create(
            order=order1,
            doc_type='Commercial Invoice',
            defaults={'file_name': 'CI-AABA-0071.pdf', 'file_url': None, 'uploaded_by': sup1}
        )

        PaymentTracking.objects.get_or_create(
            order=order1,
            defaults={
                'status': 'swift_confirmed',
                'amount': 51360,
                'swift_reference': 'SWFT2026091247',
                'bank_name': 'Emirates NBD',
                'remittance_date': '2026-09-14'
            }
        )

        self.stdout.write(self.style.SUCCESS('Successfully seeded initial trade data.'))
