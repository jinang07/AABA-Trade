import uuid
from django.core.management.base import BaseCommand
from apps.trade.models import KnowledgeArticle, KnowledgeDocument, ArabOpportunity, OpportunityDocument

class Command(BaseCommand):
    help = 'Seed exactly 5 comprehensive Trade Opportunities (Tenders) and 5 Trade Compliance Knowledge Articles with attached documents'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding Trade Opportunities and Knowledge Articles (5 each)...')

        # Wipe existing documents, articles, and opportunities
        KnowledgeDocument.objects.all().delete()
        KnowledgeArticle.objects.all().delete()
        OpportunityDocument.objects.all().delete()
        ArabOpportunity.objects.all().delete()

        # 1. 5 Comprehensive Knowledge Articles
        articles_data = [
            {
                'title': 'SASO Saber Certification & PCoC Guide for Saudi Arabia Imports',
                'category': 'Standards & Certifications',
                'region': 'Saudi Arabia (GCC)',
                'summary': 'A comprehensive compliance manual for Indian exporters registering regulated building materials, machinery, textiles, chemicals, and auto parts on the official Saudi Saber electronic system.',
                'body': '''The Saudi Standards, Metrology and Quality Organization (SASO) mandates that all shipments entering the Kingdom of Saudi Arabia must be registered through the electronic platform Saber. 

### Why Saber Certification is Compulsory
Saber is designed to protect consumers from non-conforming products and streamline customs clearance. Without valid Saber certificates, shipments will be detained at Saudi seaports (Jeddah Islamic Port, King Abdulaziz Port Dammam) and subject to heavy demurrage or re-exportation.

### The Two-Stage Certification Process
1. **Product Certificate of Conformity (PCoC)**:
   - Applied online via Saber by the Saudi importer or authorized agent.
   - Issued by an approved Conformity Assessment Body (CAB) such as TÜV, SGS, Intertek, or Bureau Veritas.
   - Valid for 1 year per product model/family. Requires factory test reports and technical documentation.
2. **Shipment Certificate of Conformity (SCoC)**:
   - Generated for each individual consignment once the PCoC is approved.
   - Verified against the commercial invoice and packing list.
   - Required for customs clearance at Zakat, Tax and Customs Authority (ZATCA) border points.

### Required Documentation from Indian Exporters
- Test reports from an ISO/IEC 17025 accredited laboratory (less than 2 years old).
- Product images showing Arabic and English bilingual labeling.
- Country of origin marking ('Made in India') permanently molded, etched, or printed.
- Commercial invoice with exact HS code matching the Saber PCoC entry.''',
                'key_takeaways': '''• All regulated goods entering Saudi Arabia require both PCoC (1-year validity) and SCoC (per consignment).
• Test reports must originate from ISO/IEC 17025 accredited laboratories.
• Dual-language labeling (Arabic & English) and permanent 'Made in India' marking are strictly checked by ZATCA customs.
• Partner only with SASO-notified Conformity Assessment Bodies (TÜV, SGS, Intertek, RINA).''',
                'pdf_url': 'https://saber.sa/resources/saso-saber-exporter-handbook-2026.pdf',
                'pdf_name': 'SASO-Saber-Compliance-Handbook-2026.pdf',
                'source_url': 'https://saber.sa',
                'documents': [
                    {
                        'title': 'SASO Technical Regulation Manual (TR-2026)',
                        'external_url': 'https://saber.sa/docs/saso-technical-regulation-manual.pdf',
                        'file_size_display': '1.2 MB',
                    },
                    {
                        'title': 'Saudi ZATCA Customs Clearance Checklist',
                        'external_url': 'https://zatca.gov.sa/docs/customs-clearance-checklist-en.pdf',
                        'file_size_display': '450 KB',
                    }
                ]
            },
            {
                'title': 'India-UAE CEPA: How to Claim 0% Customs Duty on Over 90% Tariff Lines',
                'category': 'Trade Agreements & Tariffs',
                'region': 'UAE (GCC)',
                'summary': 'Actionable playbook for Indian manufacturers and exporters to leverage the Comprehensive Economic Partnership Agreement (CEPA) for zero-duty tariff preference when shipping into the United Arab Emirates.',
                'body': '''The India-UAE Comprehensive Economic Partnership Agreement (CEPA) is a landmark bilateral trade pact offering preferential tariff treatment across thousands of product lines including textiles, gems & jewellery, engineering goods, chemicals, auto parts, and agriculture.

### Understanding Rules of Origin (ROO)
To qualify for zero customs duty upon arrival at UAE ports (Jebel Ali, Port Khalid, Khalifa Port), goods must satisfy either of the following criteria:
1. **Wholly Obtained**: Products harvested, grown, or mined entirely in India.
2. **Value Addition Criteria**: Products with minimum 35% Value Addition (VA) in India alongside a Change in Tariff Sub-Heading (CTSH) at the 6-digit HS code level.

### Electronic Certificate of Origin (e-COO) Application Workflow
- Exporters must register on the Directorate General of Foreign Trade (DGFT) Trade Portal (coo.dgft.gov.in).
- Upload purchase vouchers, bill of materials (BOM), and manufacturing process charts validating 35% domestic value addition.
- Authorized issuing agencies (e.g. Export Inspection Council, EEPC, FIEO, Texprocil) digitally review and issue the CEPA e-COO with verifiable QR codes.
- The UAE importer submits the e-COO number into Dubai Customs / Federal Authority for Identity, Citizenship, Customs and Port Security (ICP) to obtain duty exemption.

### Common Pitfalls to Avoid
- Submitting generic chambers of commerce non-preferential certificates instead of official DGFT CEPA preferential COO.
- Discrepancies between the product description on the commercial invoice, bill of lading, and the CEPA certificate.''',
                'key_takeaways': '''• Over 90% of Indian export lines enjoy immediate 0% customs duty in the UAE under CEPA.
• Minimum 35% domestic value addition (CTSH + VA) is mandatory for manufactured goods.
• All CEPA Certificates of Origin must be issued electronically via DGFT portal (coo.dgft.gov.in) with digital signatures.
• UAE importers need the digital COO number prior to filing the Dubai Customs Bill of Entry.''',
                'pdf_url': 'https://www.commerce.gov.in/trade-agreements/india-uae-cepa-handbook.pdf',
                'pdf_name': 'India-UAE-CEPA-Tariff-Schedules-2026.pdf',
                'source_url': 'https://www.commerce.gov.in',
                'documents': [
                    {
                        'title': 'India-UAE CEPA Preferential Tariff Schedule',
                        'external_url': 'https://www.commerce.gov.in/docs/cepa-tariff-concessions.pdf',
                        'file_size_display': '2.4 MB',
                    },
                    {
                        'title': 'DGFT Electronic COO Application Step-by-Step Guide',
                        'external_url': 'https://coo.dgft.gov.in/manual/dgft-cepa-coo-guide.pdf',
                        'file_size_display': '680 KB',
                    }
                ]
            },
            {
                'title': 'Kenya PVoC: Pre-Export Verification of Conformity Guide for East Africa',
                'category': 'Customs & Clearance',
                'region': 'East Africa (Kenya & EAC)',
                'summary': 'Essential procedures to obtain the mandatory KEBS Certificate of Conformity (CoC) before dispatching containers to Mombasa Port, avoiding 15% CIF penalties and customs delays.',
                'body': '''The Kenya Bureau of Standards (KEBS) enforces the Pre-Export Verification of Conformity (PVoC) program to ensure imported products comply with national safety, environmental, and health standards.

### Routes of Certification under Kenya PVoC
1. **Route A (Consignment Inspection - Occasional Exporters)**:
   - Physical inspection, container sealing, and laboratory testing for each export shipment.
   - Best suited for exporters shipping less than 3 times a year.
2. **Route B (Product Registration - Frequent Exporters)**:
   - Products undergo comprehensive testing once; subsequent shipments require physical inspection without repetitive lab tests.
   - Recommended for manufacturers with steady monthly volumes.
3. **Route C (Product Licensing - High Volume Manufacturers)**:
   - Factory audit and type approval. Grants fastest clearance with random spot checks.

### Mandatory Labeling and Packaging Requirements
- Packages must carry batch numbers, date of manufacture, and expiry date (for food, agro, and chemicals).
- Product manuals and safety instructions must be in English.
- Exporters must book inspection with KEBS-appointed inspection companies (Bureau Veritas, Intertek, SGS) at least 7 working days prior to stuffing containers.''',
                'key_takeaways': '''• Uncertified goods arriving at Mombasa Port face mandatory 15% CIF penalty plus local re-testing fees.
• Select Route B if you export to East Africa more than 3 times a year for faster turnaround.
• Physical container inspection and seal verification must take place before departure from Indian ports.
• All technical documentation and user safety markings must be in English.''',
                'pdf_url': 'https://www.kebs.org/pvoc-guidelines-manual.pdf',
                'pdf_name': 'Kenya-KEBS-PVoC-Exporter-Guide.pdf',
                'source_url': 'https://www.kebs.org',
                'documents': [
                    {
                        'title': 'KEBS PVoC Exporter Operating Manual 2026',
                        'external_url': 'https://www.kebs.org/docs/pvoc-program-manual-2026.pdf',
                        'file_size_display': '950 KB',
                    },
                    {
                        'title': 'Mombasa Port Clearing Guidelines & Prohibited List',
                        'external_url': 'https://www.kra.go.ke/docs/customs-mombasa-port-guide.pdf',
                        'file_size_display': '520 KB',
                    }
                ]
            },
            {
                'title': 'ICEGATE e-BRC & RoDTEP Scheme Claim Walkthrough for Indian Exporters',
                'category': 'Export Finance & Incentives',
                'region': 'India & Cross-Border',
                'summary': 'Step-by-step instructions on automated electronic Bank Realization Certificate (e-BRC) generation and monetizing Remission of Duties and Taxes on Exported Products (RoDTEP) scrips.',
                'body': '''Maximizing profitability in cross-border trade requires closing the compliance loop on inward foreign remittances and claiming Government of India export incentives.

### The Modern Self-Certification e-BRC System
In 2024–2026, DGFT revamped the e-BRC system to reduce dependency on bank manual uploads:
1. Authorized Dealer (AD) banks transmit inward remittance data (IRM) directly to the DGFT electronic repository.
2. Exporters link specific IRMs with corresponding Shipping Bills using their digital signature tokens on the DGFT portal.
3. Real-time validation completes within minutes, enabling prompt application for export benefits.

### Monetizing RoDTEP & Duty Drawback
- Ensure the shipping bill clearly mentions the RoDTEP claim flag ('Y') and correct tariff schedule code.
- Once the Electronic General Manifest (EGM) is filed by the shipping line, an electronic RoDTEP ledger credit is generated in your ICEGATE customs account.
- RoDTEP scrips can be used to pay basic customs duty on raw material imports or sold/transferred to other importers on the open market at face value.''',
                'key_takeaways': '''• Always ensure Shipping Bills carry the RoDTEP 'Y' declaration code during export filing.
• Inward foreign remittances must be realized within 9 months as per RBI FEMA guidelines.
• Self-certification e-BRC on the DGFT portal speeds up GST export refund verification.
• RoDTEP credits can be utilized for import duties or transferred to third-party importers.''',
                'pdf_url': 'https://www.dgft.gov.in/ebrc-rodtep-guide.pdf',
                'pdf_name': 'ICEGATE-eBRC-RoDTEP-Filing-Manual.pdf',
                'source_url': 'https://www.icegate.gov.in',
                'documents': [
                    {
                        'title': 'DGFT Self-Certification e-BRC User Handbook',
                        'external_url': 'https://www.dgft.gov.in/docs/ebrc-user-guide.pdf',
                        'file_size_display': '1.1 MB',
                    },
                    {
                        'title': 'RoDTEP Rate Schedule & ICEGATE Credit Ledger Guide',
                        'external_url': 'https://www.icegate.gov.in/docs/rodtep-schedule-icegate.pdf',
                        'file_size_display': '830 KB',
                    }
                ]
            },
            {
                'title': 'Egypt ACI & CargoX System: Filing Mandatory ACID Numbers for Seaport Clearance',
                'category': 'Customs & Clearance',
                'region': 'Egypt & North Africa',
                'summary': 'Mandatory protocol for Indian exporters to register on CargoX blockchain platform and obtain the 19-digit ACID number before loading containers bound for Egyptian ports.',
                'body': '''The Egyptian Ministry of Finance operates the Advance Cargo Information (ACI) system through the unified national customs platform Nafeza and the CargoX blockchain document transfer service.

### How the ACI System Operates
- Egyptian importers must register import requests on Nafeza at least 48 hours before cargo dispatch.
- Upon approval, a unique 19-digit Advanced Cargo Information Declaration (ACID) number is issued.
- The ACID number, along with the Egyptian importer tax number and Indian exporter tax ID (GSTIN/IEC), MUST be printed on the Bill of Lading, Commercial Invoice, and Packing List.

### Blockchain Document Submission via CargoX
- Exporters create and verify an official company account on CargoX.
- Upload structured drafts of the commercial invoice, certificate of origin, and bill of lading at least 48 hours before vessel departure.
- Failure to obtain or print the ACID number will cause the shipping line to refuse cargo loading, as Egyptian ports will automatically order immediate re-export at shipper expense.''',
                'key_takeaways': '''• Never load cargo to Egypt without a verified 19-digit ACID number issued by Nafeza.
• ACID number, Importer Tax ID, and Exporter GSTIN/IEC must appear on all transport and commercial documents.
• Exporters must maintain an active, verified account on the CargoX platform with digital units.
• Submissions must be finalized at least 48 hours before vessel departure from Indian ports.''',
                'pdf_url': 'https://www.nafeza.gov.eg/en/site/aci-guide.pdf',
                'pdf_name': 'Egypt-ACI-CargoX-Compliance-Guide.pdf',
                'source_url': 'https://www.nafeza.gov.eg',
                'documents': [
                    {
                        'title': 'Nafeza ACI Registration & CargoX Upload Guide',
                        'external_url': 'https://www.nafeza.gov.eg/docs/nafeza-cargox-guide.pdf',
                        'file_size_display': '1.4 MB',
                    },
                    {
                        'title': 'Egyptian Customs Authority Resolution No. 38/2021 Reference',
                        'external_url': 'https://www.customs.gov.eg/docs/decree-38-aci.pdf',
                        'file_size_display': '780 KB',
                    }
                ]
            }
        ]

        # 2. 5 Comprehensive Trade Opportunities (Tenders)
        opportunities_data = [
            {
                'title': 'Supply of Anti-Slip Vitrified Tiles & Vitreous Sanitaryware for NEOM Coastal Communities',
                'country': 'Saudi Arabia',
                'sector': 'Infrastructure & Construction',
                'buyer_entity': 'NEOM Infrastructure & Housing Procurement Authority',
                'value_usd': 4200000.0,
                'deadline': '2026-12-15',
                'source_url': 'https://etimad.sa/tenders/neom-coastal-tiles',
                'pdf_url': 'https://etimad.sa/dossiers/NEOM-Tender-Dossier-Tiles-2026.pdf',
                'pdf_name': 'NEOM-Tender-BOQ-Tiles-Sanitaryware.pdf',
                'description': 'Procurement of 420,000 sq. meters of heavy-traffic porcelain vitrified floor tiles (600x600mm & 800x800mm, R11 slip resistance) and 3,200 wall-hung rimless water closets for worker residential communities and commercial facilities at NEOM, Tabuk Province.',
                'requirements': '• SASO Saber Product Certificate (PCoC) mandatory prior to award.\n• Palletized wooden crate export packing with shrink-wrap and corner protectors.\n• Minimum factory production capacity of 25,000 sq. meters/day.\n• Delivery terms: CIF Duba Port / Neom Port, Saudi Arabia.',
                'submission_portal': 'https://etimad.sa',
                'contact_email': 'neom-procurement@etimad.sa',
                'status': 'Active',
                'documents': [
                    {
                        'title': 'NEOM Coastal Communities BOQ & Tile Schedules.pdf',
                        'external_url': 'https://etimad.sa/docs/neom-boq-tiles-2026.pdf',
                        'file_size_display': '2.8 MB',
                    },
                    {
                        'title': 'NEOM Vendor Prequalification Criteria & Submission Form.pdf',
                        'external_url': 'https://etimad.sa/docs/neom-prequalification-form.pdf',
                        'file_size_display': '1.1 MB',
                    }
                ]
            },
            {
                'title': 'Turnkey Supply of Hot-Dip Galvanized Structural Steel Profiles for Mohammed bin Rashid Solar Park',
                'country': 'UAE',
                'sector': 'Renewable Energy & Power',
                'buyer_entity': 'Dubai Electricity and Water Authority (DEWA) EPC Consortium',
                'value_usd': 6800000.0,
                'deadline': '2026-11-30',
                'source_url': 'https://www.dewa.gov.ae/en/supplier/solar-steel-tender',
                'pdf_url': 'https://www.dewa.gov.ae/docs/DEWA-Solar-Park-Steel-Spec-2026.pdf',
                'pdf_name': 'DEWA-Solar-Canopy-Steel-Specs.pdf',
                'description': 'Supply of 3,200 Metric Tons of hot-dip galvanized C-channels, square hollow sections (SHS), and cold-formed strut channels for solar mounting structures and substation framing at Phase VI of the MBR Solar Park, Seih Al-Dahal, Dubai.',
                'requirements': '• Steel Grade S355JR / ASTM A500 Grade B with minimum 450 g/m² zinc coating.\n• Mill Test Certificate EN 10204 Type 3.1 mandatory for all heats.\n• India-UAE CEPA Certificate of Origin to qualify for 0% customs duty.\n• Delivery terms: CIF Jebel Ali Port, Dubai with staggered monthly shipments.',
                'submission_portal': 'https://www.dewa.gov.ae/supplier-portal',
                'contact_email': 'solar-epc-tenders@dewa-partners.ae',
                'status': 'Active',
                'documents': [
                    {
                        'title': 'DEWA Solar Park Phase VI Structural Framing BOQ.pdf',
                        'external_url': 'https://www.dewa.gov.ae/docs/dewa-solar-boq.pdf',
                        'file_size_display': '3.5 MB',
                    },
                    {
                        'title': 'Galvanization Quality Compliance & Inspection Protocol.pdf',
                        'external_url': 'https://www.dewa.gov.ae/docs/galvanization-protocol.pdf',
                        'file_size_display': '890 KB',
                    }
                ]
            },
            {
                'title': 'Annual Supply Contract: Premium Extra Bold Spices & Dehydrated Agro Commodities',
                'country': 'Qatar',
                'sector': 'Agri & Food Processing',
                'buyer_entity': 'Al Meera Consumer Goods Company QPSC',
                'value_usd': 1950000.0,
                'deadline': '2026-12-10',
                'source_url': 'https://www.almeera.com.qa/vendor-opportunities',
                'pdf_url': 'https://www.almeera.com.qa/docs/AlMeera-Spices-Tender-RFP.pdf',
                'pdf_name': 'AlMeera-Spices-Procurement-RFP.pdf',
                'description': 'Long-term procurement contract for retail packaged and bulk Indian agricultural commodities including green cardamom (8mm+ jumbo), Salem polished turmeric fingers, steam-sterilized Tellicherry black pepper (TGSEB), and dehydrated white onion flakes for hypermarket chain distribution across Qatar.',
                'requirements': '• Qatar Ministry of Public Health (MOPH) compliance and valid Halal Certification.\n• Heavy metals, aflatoxin, and pesticide residue certificates from NABL accredited lab.\n• Vacuum-sealed 5kg / 25kg export bags inside corrugated outer cartons.\n• Delivery terms: CIF Hamad Port, Doha, Qatar.',
                'submission_portal': 'https://www.almeera.com.qa/vendor-portal',
                'contact_email': 'agro-import@almeera.com.qa',
                'status': 'Active',
                'documents': [
                    {
                        'title': 'Al Meera Annual Spices Procurement Specifications & Volume Matrix.pdf',
                        'external_url': 'https://www.almeera.com.qa/docs/spices-matrix-2026.pdf',
                        'file_size_display': '1.6 MB',
                    },
                    {
                        'title': 'MOPH Food Import Standards & Labelling Guidelines.pdf',
                        'external_url': 'https://www.moph.gov.qa/docs/food-import-guidelines.pdf',
                        'file_size_display': '750 KB',
                    }
                ]
            },
            {
                'title': 'Procurement of Heavy-Duty Commercial Vehicle Brake Drums, Discs & Hub Bearings',
                'country': 'Egypt',
                'sector': 'Engineering & Machinery',
                'buyer_entity': 'Arab Organization for Industrialization (AOI) Transport Division',
                'value_usd': 3400000.0,
                'deadline': '2026-12-20',
                'source_url': 'https://www.aoi.org.eg/tenders/commercial-brake-parts',
                'pdf_url': 'https://www.aoi.org.eg/docs/AOI-Brake-Rotors-BOQ-2026.pdf',
                'pdf_name': 'AOI-Commercial-Brake-Specs.pdf',
                'description': 'Supply of 15,000 sets of dynamically balanced grey cast iron brake drums and ventilated brake discs for Mercedes-Benz Actros and Volvo FH heavy commercial haulage fleets operating along the Cairo-Alexandria trade highway.',
                'requirements': '• Material grade HT250 / GG25 with Brinell Hardness 187-241 HB.\n• ECE R90 homolgation certificates and ISO/TS 16949 quality assurance.\n• Mandatory 19-digit ACID registration number via CargoX / Nafeza before vessel loading.\n• Delivery terms: CFR Alexandria Port / Sokhna Port, Egypt.',
                'submission_portal': 'https://www.aoi.org.eg/tenders-portal',
                'contact_email': 'transport-procurement@aoi-egypt.com',
                'status': 'Active',
                'documents': [
                    {
                        'title': 'AOI Transport Commercial Vehicle Brake Drum Specifications.pdf',
                        'external_url': 'https://www.aoi.org.eg/docs/aoi-brake-specs.pdf',
                        'file_size_display': '2.1 MB',
                    },
                    {
                        'title': 'Egypt Nafeza CargoX Shipping & Clearance Protocol.pdf',
                        'external_url': 'https://www.aoi.org.eg/docs/cargox-shipping-protocol.pdf',
                        'file_size_display': '620 KB',
                    }
                ]
            },
            {
                'title': 'Supply of High-Volume Combed Cotton Hosiery Knitting Yarn & Denim Fabrics',
                'country': 'Kenya',
                'sector': 'Textiles & Apparel',
                'buyer_entity': 'Athi River Export Processing Zone (EPZ) Garment Consortium',
                'value_usd': 2300000.0,
                'deadline': '2026-12-05',
                'source_url': 'https://epzakenya.com/tenders/textile-supplies',
                'pdf_url': 'https://epzakenya.com/docs/EPZ-Cotton-Yarn-BOQ.pdf',
                'pdf_name': 'EPZ-Cotton-Yarn-Denim-Tender.pdf',
                'description': 'Procurement of 10 x 40ft High Cube containers of 100% combed cotton ring-spun knitting yarn (Ne 30s & Ne 32s) and 75,000 meters of 12 oz stretch indigo denim fabrics for apparel manufacturing facilities exporting duty-free under AGOA to the US and EU markets.',
                'requirements': '• Uster quality percentile <=10% with CSP >2850 on cotton yarns.\n• KEBS Certificate of Conformity (CoC) issued under Kenya PVoC Route B.\n• OEKO-TEX Standard 100 certification for dyes and chemicals.\n• Delivery terms: CIF Mombasa Port, Kenya.',
                'submission_portal': 'https://epzakenya.com/procurement-portal',
                'contact_email': 'textiles-tenders@epz-kenya.com',
                'status': 'Active',
                'documents': [
                    {
                        'title': 'EPZ Garment Consortium Textile Supply BOQ & Delivery Schedule.pdf',
                        'external_url': 'https://epzakenya.com/docs/epz-textile-boq.pdf',
                        'file_size_display': '1.8 MB',
                    },
                    {
                        'title': 'KEBS PVoC Textile Quality Inspection Form.pdf',
                        'external_url': 'https://epzakenya.com/docs/kebs-inspection-form.pdf',
                        'file_size_display': '540 KB',
                    }
                ]
            }
        ]

        # Insert Knowledge Articles and Documents
        for art in articles_data:
            docs = art.pop('documents', [])
            article_obj = KnowledgeArticle.objects.create(**art)
            for d in docs:
                KnowledgeDocument.objects.create(article=article_obj, **d)

        self.stdout.write(self.style.SUCCESS(f"Successfully seeded {len(articles_data)} Knowledge Articles and their documents."))

        # Insert Trade Opportunities and Documents
        for opp in opportunities_data:
            docs = opp.pop('documents', [])
            opp_obj = ArabOpportunity.objects.create(**opp)
            for d in docs:
                OpportunityDocument.objects.create(opportunity=opp_obj, **d)

        self.stdout.write(self.style.SUCCESS(f"Successfully seeded {len(opportunities_data)} Trade Opportunities and their documents."))
