import os
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from apps.accounts.models import Profile
from apps.trade.models import (
    RFQRequest, RFQQuote, KnowledgeArticle, ArabOpportunity, SupplierCatalog
)

class Command(BaseCommand):
    help = 'Wipe all dummy data (RFQs, Quotes, Catalogs, Articles, Opportunities) and seed clean 4 Suppliers, 4 Buyers, and 1 Admin'

    def handle(self, *args, **kwargs):
        self.stdout.write('Purging all database records (RFQs, quotes, catalogs, articles, opportunities, profiles, users)...')

        # 1. Purge all operational and content data
        RFQQuote.objects.all().delete()
        RFQRequest.objects.all().delete()
        SupplierCatalog.objects.all().delete()
        KnowledgeArticle.objects.all().delete()
        ArabOpportunity.objects.all().delete()
        Token.objects.all().delete()
        Profile.objects.all().delete()
        User.objects.all().delete()

        self.stdout.write('All records deleted. Creating fresh accounts...')

        seed_password = os.environ.get('AABA_SEED_PASSWORD', 'AabaDev#2026!Secure')

        # 2. Create Admin Superuser
        admin_user = User.objects.create_superuser(
            username='admin@aaba.com',
            email='admin@aaba.com',
            password=seed_password
        )
        Profile.objects.create(
            user=admin_user,
            email='admin@aaba.com',
            role='supplier',
            company_name='AABA Platform Admin',
            contact_name='System Admin',
            country='India',
            city='Mumbai',
            phone='+91 99000 00000',
            whatsapp='+91 99000 00000',
            verification_tier='gold',
            is_subscribed=True,
            subscription_plan='yearly',
            about='System Administrator account for AABA platform.'
        )
        Token.objects.create(user=admin_user)
        self.stdout.write('Created Admin: admin@aaba.com')

        # Helper to create user, profile & token
        def create_account(email, role, company_name, contact_name, country, city, phone, tier='verified', is_subscribed=False, plan='free', industries=None, about=''):
            user = User.objects.create_user(
                username=email,
                email=email,
                password=seed_password
            )
            profile = Profile.objects.create(
                user=user,
                email=email,
                role=role,
                company_name=company_name,
                contact_name=contact_name,
                country=country,
                city=city,
                phone=phone,
                whatsapp=phone,
                verification_tier=tier,
                is_subscribed=is_subscribed,
                subscription_plan=plan,
                industry_categories=industries or [],
                about=about
            )
            Token.objects.create(user=user)
            return user, profile

        # 3. Fresh 4 Suppliers (Indian Exporters)
        suppliers = [
            {
                'email': 'supplier1@aaba.com',
                'company_name': 'Bharat Textile Mills',
                'contact_name': 'Rajesh Sharma',
                'country': 'India',
                'city': 'Surat',
                'phone': '+91 98201 11001',
                'tier': 'gold',
                'is_subscribed': True,
                'plan': 'monthly',
                'industries': ['Textiles & Apparel', 'Fabrics'],
                'about': 'Leading manufacturer and exporter of synthetic fabrics, cotton yarn, and traditional garments.'
            },
            {
                'email': 'supplier2@aaba.com',
                'company_name': 'Deccan Spices & Agro Exports',
                'contact_name': 'Ananya Iyer',
                'country': 'India',
                'city': 'Kochi',
                'phone': '+91 98450 22002',
                'tier': 'gold',
                'is_subscribed': True,
                'plan': 'monthly',
                'industries': ['Agriculture & Food', 'Spices'],
                'about': 'Exporter of premium Indian spices, cardamoms, black pepper, turmeric, and organic pulses.'
            },
            {
                'email': 'supplier3@aaba.com',
                'company_name': 'Precision Auto Parts Pvt Ltd',
                'contact_name': 'Vikram Malhotra',
                'country': 'India',
                'city': 'Pune',
                'phone': '+91 98220 33003',
                'tier': 'verified',
                'is_subscribed': False,
                'plan': 'free',
                'industries': ['Automotive', 'Machinery & Tools'],
                'about': 'Manufacturer of precision CNC turned automotive parts, fasteners, and hydraulic equipment.'
            },
            {
                'email': 'supplier4@aaba.com',
                'company_name': 'Gujarat Vitrified Ceramics',
                'contact_name': 'Hardik Patel',
                'country': 'India',
                'city': 'Morbi',
                'phone': '+91 98980 44004',
                'tier': 'basic',
                'is_subscribed': False,
                'plan': 'free',
                'industries': ['Construction & Ceramics', 'Building Materials'],
                'about': 'Producer of high-grade vitrified floor tiles, porcelain slabs, and sanitaryware.'
            },
        ]

        created_suppliers = {}
        for s in suppliers:
            u, p = create_account(
                email=s['email'],
                role='supplier',
                company_name=s['company_name'],
                contact_name=s['contact_name'],
                country=s['country'],
                city=s['city'],
                phone=s['phone'],
                tier=s['tier'],
                is_subscribed=s['is_subscribed'],
                plan=s['plan'],
                industries=s['industries'],
                about=s['about']
            )
            created_suppliers[s['email']] = p
            self.stdout.write(f"Created Supplier: {s['email']}")

        # 4. Fresh 4 Buyers (Overseas Importers)
        buyers = [
            {
                'email': 'buyer1@aaba.com',
                'company_name': 'Dubai Gulf Trading LLC',
                'contact_name': 'Tariq Al-Mansoor',
                'country': 'UAE',
                'city': 'Dubai',
                'phone': '+971 4 881 1101',
                'tier': 'verified',
                'industries': ['Ceramics', 'Tiles', 'Steel', 'Construction & Ceramics', 'Building Materials'],
                'about': 'Premier distributor of construction materials and architectural finishes in the UAE and GCC.'
            },
            {
                'email': 'buyer2@aaba.com',
                'company_name': 'Riyadh Retail & Hospitality Group',
                'contact_name': 'Fahad Al-Subaie',
                'country': 'Saudi Arabia',
                'city': 'Riyadh',
                'phone': '+966 11 234 2202',
                'tier': 'verified',
                'industries': ['Spices', 'Agro', 'Agriculture & Food', 'Food & Beverage'],
                'about': 'Major importer and supply chain partner for luxury hotels and supermarket chains across Saudi Arabia.'
            },
            {
                'email': 'buyer3@aaba.com',
                'company_name': 'Cairo Industrial Supplies SAE',
                'contact_name': 'Ahmed Zaki',
                'country': 'Egypt',
                'city': 'Cairo',
                'phone': '+20 2 2771 3303',
                'tier': 'verified',
                'industries': ['Engineering & Machinery', 'Automotive', 'Steel', 'Machinery & Tools'],
                'about': 'Industrial procurement house supplying manufacturing plants and maintenance contractors in North Africa.'
            },
            {
                'email': 'buyer4@aaba.com',
                'company_name': 'Nairobi Apparel & Fashion Co',
                'contact_name': 'David Ochieng',
                'country': 'Kenya',
                'city': 'Nairobi',
                'phone': '+254 20 690 4404',
                'tier': 'basic',
                'industries': ['Textiles', 'Textiles & Apparel', 'Fabrics'],
                'about': 'East African retail fashion chain and uniform manufacturer importing bulk fabrics and garments.'
            },
        ]

        created_buyers = {}
        for b in buyers:
            u, p = create_account(
                email=b['email'],
                role='buyer',
                company_name=b['company_name'],
                contact_name=b['contact_name'],
                country=b['country'],
                city=b['city'],
                phone=b['phone'],
                tier=b['tier'],
                is_subscribed=False,
                plan='free',
                industries=b['industries'],
                about=b['about']
            )
            created_buyers[b['email']] = p
            self.stdout.write(f"Created Buyer: {b['email']}")

        # 5. Add 3 Products from each Supplier (12 products total)
        sup1 = created_suppliers['supplier1@aaba.com']
        sup2 = created_suppliers['supplier2@aaba.com']
        sup3 = created_suppliers['supplier3@aaba.com']
        sup4 = created_suppliers['supplier4@aaba.com']

        products_data = [
            # Supplier 1: Bharat Textile Mills
            {
                'supplier': sup1,
                'product_name': 'Premium Combed Cotton Ring-Spun Yarn (Count 30s/1 & 40s/1)',
                'category': 'Textiles',
                'hs_code': '520522',
                'moq': 5000,
                'indicative_price': 285.0,
                'unit': 'KG',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1606760227091-3dd870d97f1d?auto=format&fit=crop&w=800&q=80'
                ],
                'description': '100% combed ring-spun cotton yarn engineered for circular knitting and high-speed air-jet weaving. High tensile strength, low imperfection (IPI) index, and uniform dye absorption. Export packaging in carton boxes or palletized cone wraps.'
            },
            {
                'supplier': sup1,
                'product_name': 'Heavyweight Raw Indigo Denim Fabric (14.5 oz Cotton-Spandex)',
                'category': 'Textiles',
                'hs_code': '520942',
                'moq': 2000,
                'indicative_price': 340.0,
                'unit': 'Meters',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80'
                ],
                'description': '3/1 right-hand twill indigo denim woven on projectile looms. 98% cotton, 2% elastane for premium comfort stretch. Mercerized and sanforized finish suitable for jeans, jackets, and industrial workwear.'
            },
            {
                'supplier': sup1,
                'product_name': 'Embroidered Georgette & Chiffon Fabric for Modest Wear',
                'category': 'Textiles',
                'hs_code': '540754',
                'moq': 1500,
                'indicative_price': 420.0,
                'unit': 'Meters',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'High-twist polyester georgette featuring intricate zari embroidery and multi-head sequin patterns. Ideal for Arab kaftans, abayas, festive dresses, and evening garments. Color fastness grade 4+.'
            },

            # Supplier 2: Deccan Spices & Agro Exports
            {
                'supplier': sup2,
                'product_name': 'Alleppey Green Extra Bold Cardamom (8mm+ AGBC)',
                'category': 'Spices',
                'hs_code': '090831',
                'moq': 500,
                'indicative_price': 2450.0,
                'unit': 'KG',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1615485500704-8e990f9900f7?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1599940824399-b87987ceb72a?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Sun-cured premium grade Malabar & Alleppey green cardamom pods graded 8mm and above. Deep aromatic volatile oil content >7.5%, moisture <10%, vacuum nitrogen packed in master cartons for freshness retention.'
            },
            {
                'supplier': sup2,
                'product_name': 'Tellicherry Garbled Special Extra Bold Black Pepper (TGSEB)',
                'category': 'Spices',
                'hs_code': '090411',
                'moq': 1000,
                'indicative_price': 680.0,
                'unit': 'KG',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1509358271058-acd22cc93898?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Export-grade Malabar black peppercorns sifted to 4.75mm diameter. Piperine content >5.5%, bulk density 570 g/L. Free from extraneous matter, certified steam sterilized and aflatoxin tested for GCC import compliance.'
            },
            {
                'supplier': sup2,
                'product_name': 'Organic Salem Curcumin Turmeric Finger (Curcumin 4.5%+)',
                'category': 'Agro',
                'hs_code': '091030',
                'moq': 2000,
                'indicative_price': 195.0,
                'unit': 'KG',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1509358271058-acd22cc93898?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Cleaned, polished Salem whole turmeric fingers grown naturally in volcanic soil. High natural curcumin content (minimum 4.5%), non-irradiated, zero artificial coloring or chromate, packed in 25kg PP bags.'
            },

            # Supplier 3: Precision Auto Parts Pvt Ltd
            {
                'supplier': sup3,
                'product_name': 'High-Carbon Ventilated Brake Discs & Rotors (OEM Grade)',
                'category': 'Engineering & Machinery',
                'hs_code': '870830',
                'moq': 200,
                'indicative_price': 1850.0,
                'unit': 'Piece',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Precision CNC machined G3000 grade grey cast iron brake rotors with anti-rust Geomet coating. Dynamically balanced to prevent high-speed judder and thermal distortion. ISO/TS 16949 certified manufacturing.'
            },
            {
                'supplier': sup3,
                'product_name': 'Drop Forged Steel Connecting Rods & Piston Pins',
                'category': 'Engineering & Machinery',
                'hs_code': '840991',
                'moq': 500,
                'indicative_price': 920.0,
                'unit': 'Piece',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Forged 4340 chrome moly steel H-beam connecting rods for diesel and heavy commercial vehicle engines. Shot-peened surface treatment for fatigue resistance, CNC bore tolerances within 0.005mm.'
            },
            {
                'supplier': sup3,
                'product_name': 'High-Tensile Grade 10.9 & 12.9 Hex Flange Bolts & Studs',
                'category': 'Steel',
                'hs_code': '731815',
                'moq': 10000,
                'indicative_price': 28.0,
                'unit': 'Piece',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Cold-forged alloy steel structural fasteners with zinc-nickel or hot-dip galvanized finish. Withstands 1000-hour salt spray test (ASTM B117). Suitable for chassis, truck axles, and heavy industrial machinery.'
            },

            # Supplier 4: Gujarat Vitrified Ceramics
            {
                'supplier': sup4,
                'product_name': '600x1200mm Glazed Porcelain Vitrified Floor Tiles (Carving Finish)',
                'category': 'Tiles',
                'hs_code': '690721',
                'moq': 1500,
                'indicative_price': 480.0,
                'unit': 'Sq. Meter',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Full-body glazed porcelain tiles produced with Italian SACMI presses. Water absorption <0.05%, breaking strength >2000N, abrasion resistance PEI IV. SASO Saber and CE compliant for Middle Eastern construction.'
            },
            {
                'supplier': sup4,
                'product_name': '800x1600mm Sintered Stone Large Format Porcelain Slabs',
                'category': 'Ceramics',
                'hs_code': '690722',
                'moq': 800,
                'indicative_price': 950.0,
                'unit': 'Sq. Meter',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1502005229762-ee1b2b8ab98f?auto=format&fit=crop&w=800&q=80'
                ],
                'description': '12mm ultra-compact porcelain sintered slabs for luxury kitchen countertops, vanity tops, and ventilated facades. Stain resistant, heat proof up to 1200°C, scratch resistant Mohs scale 7.'
            },
            {
                'supplier': sup4,
                'product_name': 'Ceramic Water Closet & Sleek Countertop Wash Basins',
                'category': 'Ceramics',
                'hs_code': '691010',
                'moq': 300,
                'indicative_price': 2800.0,
                'unit': 'Piece',
                'currency': 'USD',
                'images': [
                    'https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=800&q=80',
                    'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=800&q=80'
                ],
                'description': 'Vitreous china rimless dual-flush one-piece toilet suites and matching above-counter art basins. Nano self-cleaning antibacterial glaze, tested under 400kg load test, WRAS and SASO certified.'
            },
        ]

        for item in products_data:
            SupplierCatalog.objects.create(**item)
        self.stdout.write(f"Added {len(products_data)} products (3 from each supplier).")

        # 6. Add 3 Requirements from each Buyer (12 requirements total)
        buyer1 = created_buyers['buyer1@aaba.com']
        buyer2 = created_buyers['buyer2@aaba.com']
        buyer3 = created_buyers['buyer3@aaba.com']
        buyer4 = created_buyers['buyer4@aaba.com']

        requirements_data = [
            # Buyer 1: Dubai Gulf Trading LLC (Dubai, UAE)
            {
                'buyer': buyer1,
                'product_title': 'Polished Vitrified Porcelain Tiles 600x600mm (Double Charge)',
                'industry_category': 'Tiles',
                'hs_code': '690721',
                'quantity': 12.0,
                'unit': 'Container',
                'target_price': 3.85,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Jebel Ali Port, Dubai',
                'delivery_timeline': 'Within 45 days',
                'decision_deadline': '2026-11-20',
                'product_description': 'Procurement of 12 x 20ft FCL double-charge nano-polished vitrified tiles for mixed-use residential tower project in Business Bay, Dubai. Palletized wooden crate packing with corner protectors required.',
                'quality_specs': 'Water absorption <=0.05%, flatness deviation <0.1%, gloss level >95 GU. SASO Saber and UAE MoIAT CoC certification required.',
                'status': 'open'
            },
            {
                'buyer': buyer1,
                'product_title': 'Structural Steel Galvanized C-Channels & Square Hollow Sections',
                'industry_category': 'Steel',
                'hs_code': '730661',
                'quantity': 150.0,
                'unit': 'Metric Tons',
                'target_price': 740.0,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Jebel Ali Port, Dubai',
                'delivery_timeline': 'Within 30 days',
                'decision_deadline': '2026-11-15',
                'product_description': 'Hot-dip galvanized rectangular and square hollow structural tubing (SHS/RHS) for industrial solar canopy and warehouse framing in JAFZA free zone.',
                'quality_specs': 'Steel grade S275JR / ASTM A500 Grade B. Minimum zinc coating 275 g/m2. Mill test certificate (EN 10204 3.1) mandatory.',
                'status': 'open'
            },
            {
                'buyer': buyer1,
                'product_title': 'Sanitaryware Suites & Wall-Hung Rimless Toilets',
                'industry_category': 'Ceramics',
                'hs_code': '691010',
                'quantity': 800.0,
                'unit': 'Pieces',
                'target_price': 48.0,
                'currency': 'USD',
                'incoterm': 'FOB',
                'destination_port': 'Mundra Port to Jebel Ali',
                'delivery_timeline': 'Within 40 days',
                'decision_deadline': '2026-11-25',
                'product_description': 'Rimless wall-mounted ceramic water closets with soft-close UF seat covers and dual-flush pneumatic mechanism for hotel renovation contract.',
                'quality_specs': 'Vitreous china grade A, water absorption <0.5%, flush volume 3/4.5L, 5-layer drop-tested export cartons.',
                'status': 'open'
            },

            # Buyer 2: Riyadh Retail & Hospitality Group (Riyadh, Saudi Arabia)
            {
                'buyer': buyer2,
                'product_title': 'Extra Bold Green Cardamom (8mm+ Jumbo AGBC)',
                'industry_category': 'Spices',
                'hs_code': '090831',
                'quantity': 10.0,
                'unit': 'Metric Tons',
                'target_price': 29.50,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Dammam Port (King Abdulaziz Port)',
                'delivery_timeline': 'Within 25 days',
                'decision_deadline': '2026-11-10',
                'product_description': 'Annual contract supply of prime green cardamom for retail supermarket distribution across Riyadh, Jeddah, and Dammam. Must be sealed in 5kg food-grade vacuum pouches inside 20kg master cartons.',
                'quality_specs': 'SFDA (Saudi Food and Drug Authority) compliant. Moisture <=9.5%, volatile oil >=7.0%, zero synthetic coloring, pesticide residues within GCC MRL limits.',
                'status': 'open'
            },
            {
                'buyer': buyer2,
                'product_title': 'Premium Steam Sterilized Black Pepper TGSEB 550GL',
                'industry_category': 'Spices',
                'hs_code': '090411',
                'quantity': 25.0,
                'unit': 'Metric Tons',
                'target_price': 8.20,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Jeddah Islamic Port',
                'delivery_timeline': 'Within 30 days',
                'decision_deadline': '2026-11-18',
                'product_description': 'Cleaned, machine-graded, steam-treated whole Tellicherry black peppercorns for commercial food processing and hotel restaurant chain.',
                'quality_specs': 'Bulk density min 550 g/L, piperine >5.0%, moisture <11%, salmonella negative in 375g, clean phytosanitary and Halal certificate required.',
                'status': 'open'
            },
            {
                'buyer': buyer2,
                'product_title': 'High Curcumin Organic Polished Turmeric Fingers',
                'industry_category': 'Agro',
                'hs_code': '091030',
                'quantity': 40.0,
                'unit': 'Metric Tons',
                'target_price': 2.45,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Dammam Port',
                'delivery_timeline': 'Within 35 days',
                'decision_deadline': '2026-11-30',
                'product_description': 'Salem or Nizamabad double-polished whole dry turmeric fingers for bulk wholesale packaging. Packed in 25kg or 50kg multi-wall jute/polypropylene bags.',
                'quality_specs': 'Curcumin content >=4.5%, total ash <6%, lead and heavy metals free, certified organic / non-GMO documentation.',
                'status': 'open'
            },

            # Buyer 3: Cairo Industrial Supplies SAE (Cairo, Egypt)
            {
                'buyer': buyer3,
                'product_title': 'Commercial Vehicle Brake Rotors & Drums for Heavy Trucks',
                'industry_category': 'Engineering & Machinery',
                'hs_code': '870830',
                'quantity': 3000.0,
                'unit': 'Pieces',
                'target_price': 24.50,
                'currency': 'USD',
                'incoterm': 'CFR',
                'destination_port': 'Alexandria Port, Egypt',
                'delivery_timeline': 'Within 45 days',
                'decision_deadline': '2026-12-05',
                'product_description': 'Heavy duty ventilated brake discs and cast iron brake drums for Mercedes Actros and MAN truck fleets operating across Egypt and North African transport corridors.',
                'quality_specs': 'Grey iron casting grade HT250 / GG25, hardness 187-241 HB. Dynamically balanced with engraved batch trace code and ECE R90 approval.',
                'status': 'open'
            },
            {
                'buyer': buyer3,
                'product_title': 'Grade 10.9 & 12.9 High-Tensile Structural Fasteners & Stud Bolts',
                'industry_category': 'Engineering & Machinery',
                'hs_code': '731815',
                'quantity': 80000.0,
                'unit': 'Pieces',
                'target_price': 0.38,
                'currency': 'USD',
                'incoterm': 'FOB',
                'destination_port': 'Nhava Sheva (JNPT) to Alexandria',
                'delivery_timeline': 'Within 30 days',
                'decision_deadline': '2026-11-28',
                'product_description': 'Assorted hex head bolts, heavy hex nuts, and threaded studs (M12 to M36) for power plant maintenance and construction engineering projects.',
                'quality_specs': 'ISO 898-1 standard, zinc trivalent passivation / hot dip galvanized, complete with tensile test and Charpy impact certificates.',
                'status': 'open'
            },
            {
                'buyer': buyer3,
                'product_title': 'Forged Steel Flanges & Seamless Butt-Weld Pipe Fittings',
                'industry_category': 'Steel',
                'hs_code': '730791',
                'quantity': 25.0,
                'unit': 'Metric Tons',
                'target_price': 1450.0,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Port Said, Egypt',
                'delivery_timeline': 'Within 40 days',
                'decision_deadline': '2026-12-10',
                'product_description': 'Weld neck and blind flanges Class 150/300 along with seamless carbon steel elbows, tees, and reducers for petroleum and water pipeline projects.',
                'quality_specs': 'ASTM A105 / A234 WPB standard, ASME B16.5 / B16.9 dimensional compliance, 100% PMI tested and NACE MR0175 compliant.',
                'status': 'open'
            },

            # Buyer 4: Nairobi Apparel & Fashion Co (Nairobi, Kenya)
            {
                'buyer': buyer4,
                'product_title': '100% Combed Cotton Ring-Spun Hosiery Yarn (Ne 30s & 32s)',
                'industry_category': 'Textiles',
                'hs_code': '520522',
                'quantity': 2.0,
                'unit': 'Container',
                'target_price': 3.40,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Mombasa Port, Kenya',
                'delivery_timeline': 'Within 35 days',
                'decision_deadline': '2026-11-22',
                'product_description': 'Procurement of 2 x 40ft High Cube containers of raw white combed cotton knitting yarn for our T-shirt and school uniform knitting mills in Nairobi.',
                'quality_specs': 'Uster quality percentile <10%, CSP >2800, electronically cleared with Autoconer, paper cones packed in PP woven bags. Kenya KEBS PVoC CoC required.',
                'status': 'open'
            },
            {
                'buyer': buyer4,
                'product_title': 'Denim Fabrics (11 oz to 13.5 oz Cotton Spandex Stretch)',
                'industry_category': 'Textiles',
                'hs_code': '520942',
                'quantity': 35000.0,
                'unit': 'Meters',
                'target_price': 4.10,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Mombasa Port, Kenya',
                'delivery_timeline': 'Within 40 days',
                'decision_deadline': '2026-12-01',
                'product_description': 'Indigo blue and sulfur black stretch denim fabric rolls for casual wear manufacturing. Width 58/60 inches, weight 12 oz, stretch recovery >85%.',
                'quality_specs': 'Shrinkage <4% warp and weft, color fastness to washing Grade 4, OEKO-TEX Standard 100 certified, roll length 100-120 meters with zero defect tags.',
                'status': 'open'
            },
            {
                'buyer': buyer4,
                'product_title': 'High-Twist Poly-Georgette & Dyed Rayon Fabrics for Women\'s Wear',
                'industry_category': 'Textiles',
                'hs_code': '540754',
                'quantity': 25000.0,
                'unit': 'Meters',
                'target_price': 2.20,
                'currency': 'USD',
                'incoterm': 'CIF',
                'destination_port': 'Mombasa Port, Kenya',
                'delivery_timeline': 'Within 30 days',
                'decision_deadline': '2026-11-15',
                'product_description': 'Printed and solid dyed breathable georgette and viscose rayon fabrics for East African ladies\' fashion and dresses collection.',
                'quality_specs': 'Weight 80-110 GSM, reactive digital printing, rub fastness wet 3-4, dry 4-5. Inspected under 4-point fabric inspection system.',
                'status': 'open'
            },
        ]

        for item in requirements_data:
            RFQRequest.objects.create(**item)
        self.stdout.write(f"Added {len(requirements_data)} requirements (3 from each buyer).")

        from django.core.management import call_command
        call_command('seed_opps_and_articles')

        self.stdout.write(self.style.SUCCESS('Successfully reset database: 4 suppliers (3 products each), 4 buyers (3 requirements each), 1 admin, 5 articles, and 6 opportunities created.'))
