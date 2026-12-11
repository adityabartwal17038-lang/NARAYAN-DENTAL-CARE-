import { count } from 'drizzle-orm';
import { db, fallbackToCloudSqlPoolIfAvailable } from './index.ts';
import {
  appointments,
  clinicSettings,
  doctorAvailability,
  doctors,
  galleryItems,
  patients,
  services,
  testimonials,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

function isConnectionHostError(err: unknown): boolean {
  const errObj = err as { code?: string; cause?: { code?: string } } | null;
  const code = errObj?.code || errObj?.cause?.code;
  return code === 'ENOTFOUND' || code === 'EAI_AGAIN' || code === 'ECONNREFUSED';
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch(async (err) => {
      if (isConnectionHostError(err) && (await fallbackToCloudSqlPoolIfAvailable())) {
        return runSeed().catch((retryErr) => {
          seedPromise = null;
          throw retryErr;
        });
      }
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

const ALL_SERVICES = [
  {
    slug: 'general-dentistry',
    name: 'General Dentistry',
    category: 'Preventive & Diagnostic',
    shortDescription:
      'Comprehensive oral examinations, digital low-dose diagnostics, and personalized preventive care plans.',
    description:
      'Our general dentistry consultations focus on early detection, enamel preservation, and long-term oral wellness. Every check-up includes a thorough tooth-by-tooth assessment, periodontal screening, oral cancer evaluation, and high-resolution intraoral imaging so you can review your oral health transparently with your dentist.',
    benefits: [
      'Early detection of cavities, micro-fractures, and gum inflammation',
      'Digital low-radiation imaging with clear visual review',
      'Tailored home-care guidance suited to your enamel and bite profile',
      'Coordinated specialist referrals when restorative or orthodontic care is indicated',
    ],
    procedureSteps: [
      'Medical and dental history review with comfort preferences',
      'Comprehensive intraoral examination and digital 3D or radiographic scan',
      'Periodontal pocket charting and bite alignment evaluation',
      'Transparent treatment roadmap and preventive schedule review',
    ],
    durationMinutes: 45,
    durationLabel: '45 mins',
    price: 500,
    imageUrl: '/src/assets/images/smile_makeover_radiant_1796996559952.jpg',
    isFeatured: true,
    displayOrder: 1,
    faqs: [
      {
        question: 'How often should I schedule a general dental exam?',
        answer:
          'Most adults benefit from a check-up every six months, though your dentist may recommend a tailored interval based on gum health and cavity risk.',
      },
      {
        question: 'Are digital dental X-rays safe?',
        answer:
          'Modern digital sensors use significantly lower radiation compared to conventional film, and are taken only when clinically indicated.',
      },
    ],
  },
  {
    slug: 'teeth-cleaning-and-scaling',
    name: 'Teeth Cleaning and Scaling',
    category: 'Preventive & Diagnostic',
    shortDescription:
      'Gentle ultrasonic biofilm removal, subgingival scaling, and guided enamel polishing for lasting gum health.',
    description:
      'Even meticulous brushing leaves mineralized tartar in hard-to-reach contours along the gumline. Our hygiene protocol pairs temperature-warmed ultrasonic scaling with fine air-polishing to comfortably remove plaque, calculus, and surface staining while respecting delicate gingival tissue.',
    benefits: [
      'Reduces plaque biofilm and mineralized tartar buildup',
      'Helps manage bleeding gums and early gingivitis',
      'Lifts superficial coffee, tea, and culinary stains',
      'Leaves enamel smooth to slow future bacterial adhesion',
    ],
    procedureSteps: [
      'Gingival sensitivity check and topical comfort gel if needed',
      'Ultrasonic piezoelectric scaling along tooth surfaces and gum margins',
      'Fine hand-instrumentation for interdental precision',
      'Air-flow polishing and optional fluoride remineralization',
    ],
    durationMinutes: 45,
    durationLabel: '45 mins',
    price: 1200,
    imageUrl: '/src/assets/images/teeth_cleaning_care_1796996958833.jpg',
    isFeatured: true,
    displayOrder: 2,
    faqs: [
      {
        question: 'Is scaling painful for sensitive teeth?',
        answer:
          'We use warmed water irrigation and gentle ultrasonic tips; numbing gel or local anesthesia is available whenever sensitivity is present.',
      },
      {
        question: 'Does scaling weaken tooth enamel?',
        answer:
          'No. Ultrasonic instruments vibrate tartar away from the tooth surface without cutting healthy enamel.',
      },
    ],
  },
  {
    slug: 'teeth-whitening',
    name: 'Teeth Whitening',
    category: 'Cosmetic & Aesthetic',
    shortDescription:
      'Clinician-supervised whitening protocols designed for gradual, even shade brightening with enamel protection.',
    description:
      'In-clinic and custom take-home whitening treatments address intrinsic and extrinsic tooth discoloration safely under dental supervision. Before treatment, your clinician evaluates existing restorations and enamel thickness to select an appropriate peroxide concentration and desensitizing regimen. Individual shade changes vary based on baseline enamel characteristics.',
    benefits: [
      'Clinician-monitored gingival barrier protection',
      'Formulated with potassium nitrate and fluoride to minimize sensitivity',
      'Even brightening across natural tooth surfaces',
      'Custom-fitted trays available for controlled maintenance',
    ],
    procedureSteps: [
      'Baseline digital shade recording and enamel suitability check',
      'Pre-treatment polishing and protective lip/gum isolation',
      'Controlled whitening gel application in 15-minute clinical cycles',
      'Post-treatment desensitizing mineral serum application',
    ],
    durationMinutes: 60,
    durationLabel: '60 mins',
    price: 6500,
    imageUrl: '/src/assets/images/teeth_whitening_care_1796996960261.jpg',
    isFeatured: true,
    displayOrder: 3,
    faqs: [
      {
        question: 'Will whitening brighten crowns or veneers?',
        answer:
          'Whitening agents only lighten natural tooth enamel; existing ceramic or composite restorations do not change color and are reviewed during consultation.',
      },
      {
        question: 'How long do whitening effects typically last?',
        answer:
          'Duration depends on diet, oral hygiene, and lifestyle habits such as coffee or tea consumption. Periodic touch-ups may help maintain brightness.',
      },
    ],
  },
  {
    slug: 'root-canal-treatment',
    name: 'Root Canal Treatment (RCT)',
    category: 'Restorative & Endodontics',
    shortDescription:
      'Microscope-assisted endodontic therapy aimed at relieving deep tooth pain and preserving your natural tooth.',
    description:
      'When decay or trauma reaches the dental pulp, endodontic therapy removes inflamed or infected tissue, disinfects the root canal anatomy, and seals the space to protect the surrounding bone. Performed under local anesthesia with magnification and rotary precision, root canal treatment helps preserve natural teeth whenever structurally restorable.',
    benefits: [
      'Targets the source of deep pulp inflammation or infection',
      'Preserves your natural tooth root and surrounding jawbone support',
      'Performed under effective local anesthesia for a calm experience',
      'Digital apex location and 3D imaging for thorough canal disinfection',
    ],
    procedureSteps: [
      'Diagnostic pulp vitality testing and 3D/periapical radiography',
      'Profound local anesthesia and sterile rubber-dam isolation',
      'Gentle shaping, ultrasonic irrigation, and disinfection of root canals',
      'Biocompatible obturation seal and protective restoration planning',
    ],
    durationMinutes: 75,
    durationLabel: '60–90 mins (1–2 visits)',
    price: 4500,
    imageUrl: '/src/assets/images/root_canal_care_1796996960135.jpg',
    isFeatured: false,
    displayOrder: 4,
    faqs: [
      {
        question: 'Is root canal treatment painful?',
        answer:
          'With modern local anesthesia and gentle isolation, most patients experience comfort comparable to receiving a standard dental filling.',
      },
      {
        question: 'Do I need a crown after a root canal?',
        answer:
          'Back teeth that sustain heavy chewing forces often benefit from a protective crown afterward to reduce the risk of fracture.',
      },
    ],
  },
  {
    slug: 'dental-implants',
    name: 'Dental Implants',
    category: 'Surgical & Implantology',
    shortDescription:
      '3D-guided titanium and zirconia tooth root replacements engineered for stability, function, and natural esthetics.',
    description:
      'Dental implants provide a fixed foundation for replacing single missing teeth, multiple teeth, or full arches without relying on adjacent healthy teeth for support. Using CBCT 3D bone mapping and digital surgical guides, our implant team evaluates bone volume, sinus anatomy, and bite dynamics before planning placement. Healing timelines depend on individual bone quality and clinical assessment.',
    benefits: [
      'Preserves neighboring teeth without grinding them down for bridges',
      'Helps maintain jawbone stimulation at the missing tooth site',
      'Custom ceramic crowns matched to surrounding tooth translucency',
      '3D CBCT-guided placement planning for anatomical precision',
    ],
    procedureSteps: [
      '3D CBCT scan, intraoral digital impression, and medical suitability review',
      'Computer-guided implant placement under local anesthesia or sedation',
      'Osseointegration healing period (typically 8–16 weeks depending on site)',
      'Custom abutment and final ceramic crown placement and bite calibration',
    ],
    durationMinutes: 90,
    durationLabel: '90 mins surgical visit + healing phase',
    price: 22000,
    imageUrl: '/src/assets/images/dental_implant_care_1796996959203.jpg',
    isFeatured: true,
    displayOrder: 5,
    faqs: [
      {
        question: 'Am I a candidate for dental implants?',
        answer:
          'Candidacy depends on jawbone density, gum health, and systemic factors such as diabetes control or smoking. A CBCT evaluation confirms your options.',
      },
      {
        question: 'How long is recovery after implant placement?',
        answer:
          'Most patients manage mild post-operative soreness with standard analgesics for 2–3 days while soft tissue heals.',
      },
    ],
  },
  {
    slug: 'braces-and-orthodontics',
    name: 'Braces and Orthodontics',
    category: 'Orthodontics',
    shortDescription:
      'Precision metal, ceramic, and self-ligating bracket systems for comprehensive bite and alignment correction.',
    description:
      'Fixed orthodontic braces remain a versatile clinical solution for complex crowding, spacing, deep bites, crossbites, and jaw alignment discrepancies in adolescents and adults. Our orthodontic team crafts individualized biomechanical plans monitored every 4–6 weeks.',
    benefits: [
      'Effective across mild to complex malocclusions and bite issues',
      'Options include low-profile stainless steel or tooth-colored ceramic brackets',
      'Continuous controlled tooth movement with predictable monitoring',
      'Custom retention program following active alignment',
    ],
    procedureSteps: [
      'Orthodontic records: digital 3D scan, photographs, and cephalometric X-ray',
      'Individualized treatment plan review and bracket system selection',
      'Comfortable bracket bonding and initial light archwire placement',
      'Scheduled 4–6 week adjustments followed by retainer fitting',
    ],
    durationMinutes: 60,
    durationLabel: '60 mins placement · 12–24 months typical',
    price: 28000,
    imageUrl: '/src/assets/images/clear_aligner_care_1796996960239.jpg',
    isFeatured: false,
    displayOrder: 6,
    faqs: [
      {
        question: 'Are ceramic braces as effective as metal braces?',
        answer:
          'Tooth-colored ceramic brackets use comparable mechanics for most cases, though your orthodontist will advise if metal brackets are preferable for specific bite forces.',
      },
      {
        question: 'Will I need retainers after braces come off?',
        answer:
          'Yes. Retainers are essential to help preserve tooth position after active orthodontic treatment.',
      },
    ],
  },
  {
    slug: 'clear-aligners',
    name: 'Clear Aligners',
    category: 'Orthodontics',
    shortDescription:
      'Removable, virtually transparent orthodontic trays mapped with 3D digital staging for discreet alignment.',
    description:
      'Clear aligner therapy uses a sequence of custom-fabricated, medical-grade polymer trays to guide teeth gradually toward improved alignment. Digital intraoral scanning replaces messy putty impressions, allowing you to preview staged orthodontic movement before beginning treatment. Outcomes depend on consistent daily wear of 20–22 hours.',
    benefits: [
      'Discreet, low-visibility appearance in social and professional settings',
      'Removable for meals, brushing, and flossing',
      'No metal brackets or wires to irritate cheeks',
      '3D intraoral scan eliminates traditional impression molds',
    ],
    procedureSteps: [
      'Digital 3D smile scan and orthodontic bite assessment',
      'Review of staged digital tooth movement plan with your orthodontist',
      'Delivery of custom aligners and placement of tooth-colored attachments if needed',
      'Progress check-ins every 6–8 weeks and final retainers',
    ],
    durationMinutes: 45,
    durationLabel: '45 mins scan · 6–18 months typical',
    price: 55000,
    imageUrl: '/src/assets/images/clear_aligner_care_1796996960239.jpg',
    isFeatured: true,
    displayOrder: 7,
    faqs: [
      {
        question: 'How many hours a day must clear aligners be worn?',
        answer:
          'Aligners are typically worn 20 to 22 hours per day, removed only for eating, drinking anything other than water, and oral hygiene.',
      },
      {
        question: 'Can clear aligners fix bite issues as well as crooked teeth?',
        answer:
          'Many mild-to-moderate crowding, spacing, and bite concerns respond well to aligners; severe skeletal discrepancies may require alternative mechanics.',
      },
    ],
  },
  {
    slug: 'tooth-extraction',
    name: 'Tooth Extraction',
    category: 'Surgical & Implantology',
    shortDescription:
      'Atraumatic, gentle tooth removal focused on preserving surrounding bone and supporting smooth healing.',
    description:
      'When a tooth is severely fractured, non-restorable due to advanced decay, or causing crowding prior to orthodontics, atraumatic extraction removes the tooth with minimal trauma to surrounding bone and gum tissue. We review replacement options—such as implants or bridges—beforehand whenever appropriate.',
    benefits: [
      'Thorough local anesthesia and optional anxiety-relief support',
      'Atraumatic micro-elevators designed to protect socket bone',
      'Detailed written post-operative care instructions and follow-up',
      'Socket preservation grafting available when future implants are planned',
    ],
    procedureSteps: [
      'Diagnostic radiograph and review of root shape and medical history',
      'Profound local anesthesia with comfort verification',
      'Controlled loosening and gentle removal of the tooth',
      'Socket cleansing, suture placement if indicated, and recovery briefing',
    ],
    durationMinutes: 45,
    durationLabel: '30–45 mins',
    price: 1000,
    imageUrl: '/assets/clinic/operatory_suite.png',
    isFeatured: false,
    displayOrder: 8,
    faqs: [
      {
        question: 'How long does initial healing take after an extraction?',
        answer:
          'Gum tissue typically closes noticeably over 1–2 weeks, with most patients resuming gentle normal routines within 48 hours.',
      },
      {
        question: 'When can I eat after a tooth extraction?',
        answer:
          'Start with cool, soft foods once numbness wears off, avoiding hot liquids, straws, and vigorous rinsing for the first 24 hours.',
      },
    ],
  },
  {
    slug: 'wisdom-tooth-removal',
    name: 'Wisdom Tooth Removal',
    category: 'Surgical & Implantology',
    shortDescription:
      '3D-assessed removal of erupted or impacted third molars by experienced oral surgery clinicians.',
    description:
      'Third molars frequently lack sufficient space to erupt cleanly, leading to partial impaction, recurrent gum inflammation, or pressure against neighboring second molars. Using panoramic or CBCT 3D imaging to map nerve proximity, our oral surgeon performs precise, comfortable wisdom tooth removal.',
    benefits: [
      '3D nerve-mapping evaluation prior to surgical removal',
      'Performed by specialist oral surgery clinicians',
      'Minimally invasive sectioning reduces jaw strain',
      'Clear post-operative swelling and comfort protocol',
    ],
    procedureSteps: [
      'Panoramic or 3D CBCT scan to assess root curvature and nerve position',
      'Local anesthesia and optional sedation discussion',
      'Gentle access, tooth sectioning if impacted, and sterile irrigation',
      'Dissolvable sutures and structured 7-day recovery guidance',
    ],
    durationMinutes: 60,
    durationLabel: '45–60 mins',
    price: 4000,
    imageUrl: '/assets/clinic/operatory_suite.png',
    isFeatured: false,
    displayOrder: 9,
    faqs: [
      {
        question: 'Do all wisdom teeth need to be removed?',
        answer:
          'Not always. Fully erupted, cleanable wisdom teeth without decay or gum pockets may simply be monitored at routine check-ups.',
      },
      {
        question: 'How much time off work or school is typical?',
        answer:
          'Many patients plan 2–3 days of rest following surgical removal of impacted molars, depending on complexity.',
      },
    ],
  },
  {
    slug: 'dental-crowns-and-bridges',
    name: 'Dental Crowns and Bridges',
    category: 'Restorative & Endodontics',
    shortDescription:
      'Custom digital-milled porcelain and zirconia restorations crafted for strength, bite harmony, and natural translucency.',
    description:
      'Crowns reinforce structurally compromised or root-canal-treated teeth, while fixed bridges replace one or more missing teeth by anchoring to adjacent supporting teeth. Digital intraoral scanning ensures a precise marginal fit and balanced occlusion without messy impression trays.',
    benefits: [
      'Metal-free zirconia and lithium disilicate ceramics for natural esthetics',
      'Digital intraoral scan for precision marginal adaptation',
      'Restores comfortable chewing strength and bite stability',
      'Custom shade matching to adjacent natural teeth',
    ],
    procedureSteps: [
      'Tooth preparation, decay removal, and structural core build-up if needed',
      'High-precision 3D optical scan and custom shade mapping',
      'Comfortable temporary restoration while the lab crafts your ceramic piece',
      'Final try-in, bite calibration, and adhesive bonding',
    ],
    durationMinutes: 60,
    durationLabel: '60 mins per visit (2 visits)',
    price: 5500,
    imageUrl: '/src/assets/images/dental_tech_scanner_1796722634235.jpg',
    isFeatured: false,
    displayOrder: 10,
    faqs: [
      {
        question: 'How long do porcelain or zirconia crowns typically last?',
        answer:
          'With attentive brushing, flossing, and regular dental visits, well-fitted ceramic crowns commonly function well for 10–15 years or longer.',
      },
      {
        question: 'Will a crown look noticeably different from my natural teeth?',
        answer:
          'Modern layered ceramics mimic natural enamel light transmission and are custom-tinted to blend smoothly with neighboring teeth.',
      },
    ],
  },
  {
    slug: 'dental-fillings',
    name: 'Dental Fillings',
    category: 'Restorative & Endodontics',
    shortDescription:
      'Tooth-colored biocompatible composite restorations that conservatively repair cavities and minor chips.',
    description:
      'We use mercury-free, nanohybrid composite resins bonded directly to prepared tooth structure. This minimally invasive technique preserves maximum healthy enamel while restoring natural contour and chewing comfort.',
    benefits: [
      '100% tooth-colored, BPA-free & mercury-free composite materials',
      'Conservative preparation preserves healthy surrounding tooth structure',
      'Micro-layered curing reduces shrinkage stress and sensitivity',
      'Polished seamlessly to blend with your natural enamel',
    ],
    procedureSteps: [
      'Local numbing (for deeper cavities) and shade selection',
      'Careful removal of decayed tooth structure under magnification',
      'Adhesive bonding and incremental layering of composite resin',
      'Anatomical sculpting, light curing, and bite polish',
    ],
    durationMinutes: 40,
    durationLabel: '30–45 mins',
    price: 1200,
    imageUrl: '/assets/clinic/operatory_suite.png',
    isFeatured: false,
    displayOrder: 11,
    faqs: [
      {
        question: 'Can I eat right after getting a composite filling?',
        answer:
          'Composite fillings cure completely under our LED light during the visit, though if you received local anesthesia you should wait until numbness fades before chewing.',
      },
      {
        question: 'Can old silver amalgam fillings be replaced?',
        answer:
          'If an older amalgam filling shows wear, marginal leakage, or fracture—or if you prefer tooth-colored aesthetics—your dentist can evaluate safe replacement.',
      },
    ],
  },
  {
    slug: 'cosmetic-dentistry',
    name: 'Cosmetic Dentistry',
    category: 'Cosmetic & Aesthetic',
    shortDescription:
      'Conservative aesthetic enhancements including edge bonding, gum contouring, and subtle harmony refinements.',
    description:
      'Cosmetic dentistry balances facial proportions, lip line, tooth symmetry, and enamel health. Rather than over-treating healthy teeth, our clinicians prioritize minimally invasive techniques—such as composite edge bonding, micro-abrasion, and whitening—tailored to your natural facial features.',
    benefits: [
      'Minimally invasive enamel-first aesthetic approach',
      'Digital smile preview before beginning irreversible steps',
      'Natural-looking translucency rather than artificial opaque white',
      'Integrates bite function with esthetic balance',
    ],
    procedureSteps: [
      'Studio smile photography and facial proportion analysis',
      'Digital consultation exploring conservative treatment pathways',
      'Mock-up trial or shade/shape refinement session',
      'Final aesthetic finishing and maintenance plan',
    ],
    durationMinutes: 60,
    durationLabel: '60 mins consultation & planning',
    price: 4500,
    imageUrl: '/src/assets/images/smile_portrait_natural_1796722633770.jpg',
    isFeatured: false,
    displayOrder: 12,
    faqs: [
      {
        question: 'What is composite bonding?',
        answer:
          'Composite bonding adds sculpted tooth-colored resin to repair chipped edges or close small gaps, often without drilling away healthy enamel.',
      },
      {
        question: 'Can I preview potential changes before treatment?',
        answer:
          'Yes. Digital smile design and trial mock-ups allow you to discuss shape and proportion preferences with your clinician beforehand.',
      },
    ],
  },
  {
    slug: 'smile-makeover',
    name: 'Smile Makeover',
    category: 'Cosmetic & Aesthetic',
    shortDescription:
      'Multidisciplinary full-smile planning combining alignment, whitening, and restorative precision tailored to you.',
    description:
      'A Smile Makeover coordinates specialists in prosthodontics, orthodontics, and periodontics when multiple functional or aesthetic concerns are present—such as worn enamel, spacing, asymmetry, and older mismatched dental work. Every plan begins with structural and gum health before aesthetic layering.',
    benefits: [
      'Coordinated specialist care under one integrated clinical roof',
      'Digital 3D smile simulation and physical trial mock-up',
      'Addresses bite wear and jaw comfort alongside aesthetics',
      'Phased treatment timeline transparent from day one',
    ],
    procedureSteps: [
      'Comprehensive diagnostic records, 3D scan, and studio photography',
      'Digital Smile Design blueprint and trial mock-up review',
      'Foundational gum, alignment, or restorative phases as indicated',
      'Final ceramic or composite refinements and protective nightguard if needed',
    ],
    durationMinutes: 75,
    durationLabel: '75 mins design consult · phased timeline',
    price: 18000,
    imageUrl: '/src/assets/images/smile_makeover_new_1796996559133.jpg',
    isFeatured: true,
    displayOrder: 13,
    faqs: [
      {
        question: 'How long does a Smile Makeover take?',
        answer:
          'Simple whitening-and-bonding plans may finish in 2–3 weeks, whereas plans involving clear aligners or implants span several months.',
      },
      {
        question: 'Are results identical to digital previews?',
        answer:
          'Digital previews are planning guides to align expectations; final clinical outcomes depend on your natural tooth anatomy, healing, and tissue response.',
      },
    ],
  },
  {
    slug: 'pediatric-dentistry',
    name: 'Pediatric Dentistry',
    category: 'Preventive & Family',
    shortDescription:
      'Gentle, anxiety-free preventive and restorative dental care tailored specifically for infants, children, and teens.',
    description:
      'Positive early dental visits build lifelong confidence. Our pediatric suite uses calm tell-show-do communication, gentle cleanings, fissure sealants, and fluoride varnish to protect growing smiles while partnering closely with parents on brushing habits and nutrition.',
    benefits: [
      'Child-friendly pacing and calm tell-show-do communication',
      'Protective molar fissure sealants to help prevent decay',
      'Early orthodontic growth and airway screening',
      'Parents welcomed chairside throughout every visit',
    ],
    procedureSteps: [
      'Friendly tour and gentle tooth-counting introduction',
      'Cavity risk assessment, enamel cleaning, and growth check',
      'Preventive fluoride varnish or molar sealants as recommended',
      'Fun parent-and-child brushing coaching',
    ],
    durationMinutes: 40,
    durationLabel: '35–45 mins',
    price: 800,
    imageUrl: '/src/assets/images/hero_dental_lounge_1796722633182.jpg',
    isFeatured: false,
    displayOrder: 14,
    faqs: [
      {
        question: 'When should my child have their first dental visit?',
        answer:
          'Dental associations recommend scheduling a first check-up by age one or within six months after the first tooth erupts.',
      },
      {
        question: 'Why treat cavities in baby teeth if they fall out?',
        answer:
          'Primary teeth hold space for adult teeth, aid nutrition and speech, and prevent pain or infection that can affect developing permanent teeth.',
      },
    ],
  },
  {
    slug: 'gum-treatment',
    name: 'Gum Treatment',
    category: 'Periodontics & Preventive',
    shortDescription:
      'Targeted periodontal therapy to calm gum inflammation, treat deep pockets, and protect tooth support.',
    description:
      'Healthy gums and supporting bone are the foundation of every smile. Our periodontal care addresses gingivitis and periodontitis through deep root surface debridement (scaling and root planing), localized antimicrobial therapy, and structured periodontal maintenance visits.',
    benefits: [
      'Reduces bacterial plaque beneath the gumline',
      'Helps stabilize bleeding, swollen, or receding gums',
      'Supports long-term retention of natural teeth and implants',
      'Comfortable local numbing during deep cleaning visits',
    ],
    procedureSteps: [
      'Full-mouth 6-point periodontal pocket charting and bone-level X-rays',
      'Local anesthesia for comfortable subgingival root planing',
      'Ultrasonic and micro-curette decontamination of root surfaces',
      '8-week healing re-evaluation and tailored maintenance schedule',
    ],
    durationMinutes: 60,
    durationLabel: '60 mins per quadrant/session',
    price: 3500,
    imageUrl: '/assets/clinic/operatory_suite.png',
    isFeatured: false,
    displayOrder: 15,
    faqs: [
      {
        question: 'What are early warning signs of gum disease?',
        answer:
          'Bleeding during brushing or flossing, persistent bad breath, swollen gums, or teeth appearing longer are common signs to get checked.',
      },
      {
        question: 'Can gum disease be managed without surgery?',
        answer:
          'Many mild-to-moderate cases respond well to thorough non-surgical scaling, root planing, and consistent home care.',
      },
    ],
  },
  {
    slug: 'dentures',
    name: 'Dentures',
    category: 'Restorative & Prosthodontics',
    shortDescription:
      'Precision-crafted partial, complete, and implant-retained dentures engineered for speech clarity and comfort.',
    description:
      'Modern removable and implant-stabilized dentures restore facial support, clear speech, and comfortable chewing when multiple or all teeth are missing. Using digital facial analysis and precision border molding, our prosthodontist designs natural-looking tooth setups with balanced bite contact.',
    benefits: [
      'Custom tooth shade, shape, and gum characterization',
      'Options for flexible partials, cast-metal frameworks, or implant-retained overdentures',
      'Restores vertical facial support and balanced chewing force',
      'Follow-up pressure-spot adjustments included',
    ],
    procedureSteps: [
      'Oral ridge evaluation and precision primary/secondary impressions',
      'Jaw relation recording and tooth-shade/shape selection',
      'Wax try-in visit to verify smile line and speech before final processing',
      'Final fitting, care coaching, and scheduled comfort checks',
    ],
    durationMinutes: 60,
    durationLabel: '4–5 visits over 3–4 weeks',
    price: 16000,
    imageUrl: '/src/assets/images/dental_implant_care_1796996959203.jpg',
    isFeatured: false,
    displayOrder: 16,
    faqs: [
      {
        question: 'What is an implant-retained denture?',
        answer:
          'It is a removable denture that snaps securely onto two to four dental implants, helping minimize slipping while speaking or eating.',
      },
      {
        question: 'How long does it take to adjust to new dentures?',
        answer:
          'Most patients adapt over 2–4 weeks of practicing speaking and starting with smaller, softer bites while minor sore spots are adjusted.',
      },
    ],
  },
  {
    slug: 'veneers',
    name: 'Veneers',
    category: 'Cosmetic & Aesthetic',
    shortDescription:
      'Ultra-thin hand-layered porcelain veneers crafted to refine tooth proportions, chips, and deep discoloration.',
    description:
      'Porcelain veneers are slender ceramic shells bonded to the front surface of teeth to address worn edges, intrinsic staining resistant to whitening, mild spacing, or asymmetric tooth shapes. Our prosthodontist emphasizes minimal-preparation techniques paired with master ceramist artistry for natural vitality.',
    benefits: [
      'Stain-resistant glazed dental porcelain with lifelike translucency',
      'Conservative enamel preparation guided by diagnostic mock-ups',
      'Custom-layered color gradation tailored to your complexion',
      'Evaluates bite balance to support veneer longevity',
    ],
    procedureSteps: [
      'Smile assessment, 3D digital scan, and studio photography',
      'Trial smile mock-up so you can evaluate aesthetics in person',
      'Conservative preparation, digital optical scan, and sleek temporary veneers',
      'Precision adhesive bonding of final ceramic veneers and bite check',
    ],
    durationMinutes: 90,
    durationLabel: '2–3 visits over 2–3 weeks',
    price: 11000,
    imageUrl: '/src/assets/images/smile_portrait_natural_1796722633770.jpg',
    isFeatured: false,
    displayOrder: 17,
    faqs: [
      {
        question: 'Do veneers always require shaving down teeth?',
        answer:
          'Preparation is tailored conservatively—often removing only a fraction of a millimeter of enamel where needed so veneers sit flush without bulkiness.',
      },
      {
        question: 'How do I care for porcelain veneers?',
        answer:
          'Brush with non-abrasive fluoride toothpaste, floss daily, avoid biting hard objects like ice, and wear a nightguard if you clench.',
      },
    ],
  },
];

async function runSeed() {
  // 1. Clinic Settings
  const existingSettings = await db.select({ value: count() }).from(clinicSettings);
  if (Number(existingSettings[0]?.value ?? 0) === 0) {
    await db.insert(clinicSettings).values({
      clinicName: 'Narayan Dental Care',
      tagline: 'Advanced Oro-Dental, Implant & Family Care · Srinagar Garhwal',
      logoUrl: '',
      heroHeadline: 'Your Smile, Our Priority.',
      heroSubtitle:
        'Experience advanced dental care with expert dentists and modern technology.',
      heroImageUrl: '/src/assets/images/hero_dental_lounge_1796722633182.jpg',
      aboutIntro:
        'Narayan Dental Care serves Srinagar Garhwal and the Alaknanda valley with comprehensive dental surgery, dental implants, root canal therapy, orthodontics, and preventive family care in a calm, hygienic clinical setting.',
      mission:
        'To provide ethical, evidence-based, minimally invasive dental treatment for families across Srinagar Garhwal, Pauri, Tehri, and Rudraprayag with complete clinical transparency.',
      vision:
        'To make modern digital diagnostics, painless root canal care, and precision implantology accessible right here in the Garhwal hills.',
      philosophy:
        'We believe lasting oral health begins with preserving natural tooth structure and honest guidance. Every patient reviews digital X-rays and clear fee estimates before treatment begins.',
      safetyNote:
        'All instruments undergo validated Class-B vacuum autoclaving with sealed sterile pouches, single-use disposables, and clean-air operatory hygiene protocols.',
      address: 'Srikot, Srinagar, Garhwal, Uttarakhand 246174, India',
      latitude: '30.2094',
      longitude: '78.8034',
      phone: '+91 1346 252 400',
      whatsappNumber: '+919412052400',
      emergencyPhone: '+91 94120 52499',
      email: 'care@narayandentalcare.in',
      workingHours: [
        { day: 'Monday – Saturday', hours: '09:30 – 19:30', isClosed: false },
        { day: 'Sunday', hours: '10:00 – 13:30 (Emergency / By Appt)', isClosed: false },
      ],
      slotSettings: {
        slotDurationMinutes: 30,
        maxAdvanceDays: 60,
        cancellationNoticeHours: 12,
      },
      holidays: ['2026-12-25', '2027-01-26'],
      bookingEnabled: true,
      socialLinks: {
        instagram: 'https://instagram.com/narayandentalcare',
        facebook: 'https://facebook.com/narayandentalcare',
        linkedin: 'https://linkedin.com/company/narayandentalcare',
        youtube: 'https://youtube.com/@narayandentalcare',
      },
      notificationSettings: {
        emailFrom: 'appointments@narayandentalcare.in',
        whatsappBusinessNumber: '+919412052400',
        sendOnSubmit: true,
        sendOnConfirm: true,
        sendOnCancel: true,
        sendOnReschedule: true,
      },
      faqs: [
        {
          question: 'Where is Narayan Dental Care located in Srinagar Garhwal?',
          answer:
            'Our clinic is conveniently located in Srikot, Srinagar, Garhwal, Uttarakhand (PIN 246174), easily reachable from NH-58 and Base Hospital Road.',
        },
        {
          question: 'How do I book or reschedule an appointment?',
          answer:
            'You can book directly online in under a minute by selecting your treatment, dentist, and open time slot. Registered patients can also manage or cancel appointments inside the Patient Portal.',
        },
        {
          question: 'What happens after I submit an online booking?',
          answer:
            'Your selected time slot is immediately held as Pending so no one else can book it. Once our clinic coordinator confirms your request, your booking status updates to Confirmed.',
        },
        {
          question: 'What is your cancellation policy?',
          answer:
            'Appointments may be cancelled directly through the Patient Portal at least 12 hours prior to your scheduled visit time, which immediately frees the slot for other patients.',
        },
        {
          question: 'Do you handle emergency toothache or dental trauma in Srinagar Garhwal?',
          answer:
            'Yes, we keep daily urgent-care slots for severe tooth pain, swelling, fractured teeth, or extractions. Call our emergency desk directly for priority guidance.',
        },
      ],
    });
  }

  // 2. Services (all 17)
  const existingServices = await db.select({ value: count() }).from(services);
  let seededServices: (typeof services.$inferSelect)[] = [];
  if (Number(existingServices[0]?.value ?? 0) === 0) {
    seededServices = await db
      .insert(services)
      .values(
        ALL_SERVICES.map((s) => ({
          ...s,
          isPublished: true,
          isDemo: true,
        }))
      )
      .returning();
  } else {
    seededServices = await db.select().from(services);
  }

  // 3. Doctors + Availability
  const existingDoctors = await db.select({ value: count() }).from(doctors);
  let seededDoctors: (typeof doctors.$inferSelect)[] = [];
  if (Number(existingDoctors[0]?.value ?? 0) === 0) {
    seededDoctors = await db
      .insert(doctors)
      .values([
        {
          name: 'Dr. Narayan',
          qualification: 'BDS, MDS (Oral & Maxillofacial Surgery)',
          specialization: 'Chief Dental Surgeon & Implantologist',
          experienceYears: 14,
          bio: 'Dr. Narayan leads comprehensive dental care, painless root canal therapy, oral surgery, dental implants, and smile rehabilitation at Narayan Dental Care in Srinagar Garhwal. Known for calm chairside communication and gentle surgical recovery.',
          photoUrl: '/src/assets/images/dr_narayan_portrait_1796996959107.jpg',
          consultationDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          consultationTimings: '09:30 – 19:00',
          isActive: true,
          isDemo: true,
          displayOrder: 1,
        },
      ])
      .returning();

    const dayMap: Record<string, number> = {
      Sunday: 0,
      Monday: 1,
      Tuesday: 2,
      Wednesday: 3,
      Thursday: 4,
      Friday: 5,
      Saturday: 6,
    };

    const availabilityRows: {
      doctorId: number;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      slotDurationMinutes: number;
      isAvailable: boolean;
    }[] = [];

    for (const doc of seededDoctors) {
      for (const dayName of doc.consultationDays) {
        const dow = dayMap[dayName];
        if (dow !== undefined) {
          availabilityRows.push({
            doctorId: doc.id,
            dayOfWeek: dow,
            startTime: '09:30',
            endTime: '18:30',
            slotDurationMinutes: 30,
            isAvailable: true,
          });
        }
      }
    }
    if (availabilityRows.length > 0) {
      await db.insert(doctorAvailability).values(availabilityRows);
    }
  } else {
    seededDoctors = await db.select().from(doctors);
  }

  // 4. Sample Testimonials (explicitly tagged isDemo: true)
  const existingTestimonials = await db.select({ value: count() }).from(testimonials);
  if (Number(existingTestimonials[0]?.value ?? 0) === 0) {
    await db.insert(testimonials).values([
      {
        patientName: 'Aarav Rawat',
        treatment: 'Clear Aligners & Scaling',
        rating: 5,
        quote:
          'Having digital 3D dental scanning and orthodontic care right here in Srinagar Garhwal saved me trips down to Dehradun. Dr. Narayan explained every treatment stage clearly.',
        outcomeSummary: '10-month clear aligner alignment + ultrasonic prophylaxis',
        isPublished: true,
        isDemo: true,
      },
      {
        patientName: 'Prakash Negi',
        treatment: '3D-Guided Dental Implant',
        rating: 5,
        quote:
          'I visited Dr. Narayan for a molar implant and impacted wisdom tooth removal. Everything was sterilized, explained transparently, and far more comfortable than I expected.',
        outcomeSummary: 'Single-tooth titanium implant & zirconia crown',
        isPublished: true,
        isDemo: true,
      },
      {
        patientName: 'Sunita Bisht',
        treatment: 'Root Canal & Ceramic Crown',
        rating: 5,
        quote:
          'I came from Pauri road with severe toothache and got relief the same afternoon. Dr. Narayan completed the RCT gently and the clinic staff were very reassuring.',
        outcomeSummary: 'Single-sitting RCT & custom ceramic crown',
        isPublished: true,
        isDemo: true,
      },
    ]);
  }

  // 5. Sample Gallery Items (explicitly tagged isDemo: true)
  const existingGallery = await db.select({ value: count() }).from(galleryItems);
  if (Number(existingGallery[0]?.value ?? 0) === 0) {
    await db.insert(galleryItems).values([
      {
        title: 'Digital Smile Rehabilitation & Minimal-Prep Veneers',
        category: 'Before & After',
        imageUrl: '/src/assets/images/smile_makeover_new_1796996559133.jpg',
        beforeSummary: 'Chipped incisal edges, uneven lateral spacing, and deep intrinsic shade variance.',
        afterSummary: 'Balanced facial midline harmony with 6 hand-layered lithium disilicate veneers.',
        description:
          'Sample illustrative clinical case demonstrating conservative ceramic layering designed to preserve natural enamel.',
        treatmentDuration: '3 weeks (3 visits)',
        isPublished: true,
        isDemo: true,
      },
      {
        title: '3D Clear Aligner Crowding Correction',
        category: 'Before & After',
        imageUrl: '/src/assets/images/clear_aligner_care_1796996960239.jpg',
        beforeSummary: 'Moderate anterior crowding and rotated upper canines causing uneven wear.',
        afterSummary: 'Expanded arch symmetry with balanced canine guidance and custom nighttime retention.',
        description:
          'Sample illustrative orthodontic progression achieved using digital 3D aligner staging.',
        treatmentDuration: '9 months',
        isPublished: true,
        isDemo: true,
      },
      {
        title: 'Private Clinical Operatory Suite',
        category: 'Clinic Facility',
        imageUrl: '/assets/clinic/operatory_suite.png',
        beforeSummary: '',
        afterSummary: '',
        description:
          'Ergonomic European treatment suite equipped with dual-display digital radiograph review, ceiling-mounted daylight optics, and HEPA air filtration.',
        treatmentDuration: '',
        isPublished: true,
        isDemo: true,
      },
      {
        title: '3D Intraoral Optical Scanner & Smile Workstation',
        category: 'Equipment',
        imageUrl: '/src/assets/images/dental_tech_scanner_1796722634235.jpg',
        beforeSummary: '',
        afterSummary: '',
        description:
          'Impression-free optical 3D scanning captures sub-20-micron crown, aligner, and veneer models in minutes.',
        treatmentDuration: '',
        isPublished: true,
        isDemo: true,
      },
      {
        title: 'Main Patient Sanctuary & Reception Lounge',
        category: 'Clinic Facility',
        imageUrl: '/src/assets/images/hero_dental_lounge_1796722633182.jpg',
        beforeSummary: '',
        afterSummary: '',
        description:
          'Sunlit limestone and soft turquoise glass lounge crafted to replace clinical waiting room anxiety with calm hospitality.',
        treatmentDuration: '',
        isPublished: true,
        isDemo: true,
      },
    ]);
  }

  // 6. Initial Sample Patient & Appointments (clearly tagged isDemo: true)
  const existingPatients = await db.select({ value: count() }).from(patients);
  if (
    Number(existingPatients[0]?.value ?? 0) === 0 &&
    seededDoctors.length > 0 &&
    seededServices.length > 0
  ) {
    const [demoPatient] = await db
      .insert(patients)
      .values({
        fullName: 'Kavita Negi (Sample Record)',
        phone: '+91 94111 22334',
        email: 'sample.patient@narayandentalcare.example',
        dateOfBirth: '1991-05-14',
        gender: 'Female',
        address: 'Srinagar Garhwal, Uttarakhand 246174',
        medicalNotes: 'No known drug allergies. Sample demonstration patient record.',
        emergencyContact: 'Rajesh Negi (+91 94111 22335)',
        isDemo: true,
      })
      .returning();

    const today = new Date();
    const tomorrow = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);
    const nextWeek = new Date(today.getTime() + 7 * 86400000).toISOString().slice(0, 10);

    await db.insert(appointments).values([
      {
        bookingCode: 'RCD-DEMO-1001',
        patientId: demoPatient.id,
        doctorId: seededDoctors[0].id,
        serviceId: seededServices[2]?.id ?? seededServices[0].id,
        appointmentDate: tomorrow,
        timeSlot: '10:30',
        patientName: demoPatient.fullName,
        patientPhone: demoPatient.phone,
        patientEmail: demoPatient.email,
        problemDescription: 'Sample consultation request for enamel shade brightening.',
        status: 'Pending',
        notes: 'Sample demo booking record for admin workflow preview.',
        isDemo: true,
      },
      {
        bookingCode: 'RCD-DEMO-1002',
        patientId: demoPatient.id,
        doctorId: seededDoctors[1]?.id ?? seededDoctors[0].id,
        serviceId: seededServices[4]?.id ?? seededServices[0].id,
        appointmentDate: nextWeek,
        timeSlot: '14:00',
        patientName: demoPatient.fullName,
        patientPhone: demoPatient.phone,
        patientEmail: demoPatient.email,
        problemDescription: 'Sample implant evaluation and CBCT scan.',
        status: 'Confirmed',
        notes: 'Sample confirmed demo booking.',
        isDemo: true,
      },
    ]);
  }
}
