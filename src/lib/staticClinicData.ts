import type {
  ClinicSettings,
  DentalService,
  Doctor,
  GalleryItem,
  TestimonialItem,
} from './types.ts';

export const STATIC_CLINIC_SETTINGS: ClinicSettings = {
  id: 1,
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
      question: 'Do you handle emergency toothache or dental trauma in Srinagar Garhwal?',
      answer:
        'Yes, we keep daily urgent-care slots for severe tooth pain, swelling, fractured teeth, or extractions. Call or WhatsApp our desk directly for priority guidance.',
    },
  ],
};

export const STATIC_DOCTORS: Doctor[] = [
  {
    id: 1,
    name: 'Dr. Narayan',
    qualification: 'BDS, MDS (Oral & Maxillofacial Surgery)',
    specialization: 'Chief Dental Surgeon & Implantologist',
    experienceYears: 14,
    bio: 'Dr. Narayan leads comprehensive dental care, painless root canal therapy, oral surgery, dental implants, and smile rehabilitation at Narayan Dental Care in Srinagar Garhwal.',
    photoUrl: '/src/assets/images/doctor_male_implant_1796722636156.jpg',
    consultationDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    consultationTimings: '09:30 – 19:00',
    isActive: true,
    isDemo: true,
    displayOrder: 1,
  },
];

const svc = (
  id: number,
  slug: string,
  name: string,
  category: string,
  shortDescription: string,
  price: number,
  durationMinutes: number,
  imageUrl: string,
  isFeatured = false
): DentalService => ({
  id,
  slug,
  name,
  category,
  shortDescription,
  description: shortDescription,
  benefits: [
    'Digital radiographic diagnosis with transparent fee estimate',
    'Class-B vacuum sterilization and gentle pain-managed protocol',
  ],
  procedureSteps: [
    'Clinical consultation and digital X-ray review with Dr. Narayan',
    'Precision comfort-focused treatment and aftercare guidance',
  ],
  faqs: [],
  price,
  durationMinutes,
  durationLabel: `${durationMinutes} mins`,
  imageUrl,
  isPublished: true,
  isFeatured,
  isDemo: true,
  displayOrder: id,
});

export const STATIC_SERVICES: DentalService[] = [
  svc(1, 'general-dentistry', 'General Dentistry', 'Preventive & Diagnostic', 'Comprehensive oral examinations, digital low-dose diagnostics, and personalized preventive care plans.', 500, 45, '/src/assets/images/dental_tech_scanner_1796722634235.jpg', true),
  svc(2, 'teeth-cleaning-polishing', 'Teeth Cleaning & Polishing', 'Preventive & Diagnostic', 'Gentle ultrasonic scaling and enamel polishing to lift plaque, tartar, and everyday surface stains.', 1000, 45, '/src/assets/images/smile_portrait_natural_1796722633770.jpg', true),
  svc(3, 'teeth-whitening', 'Teeth Whitening', 'Cosmetic & Aesthetic', 'Enamel-safe in-clinic photo-activated brightening calibrated for visibly whiter teeth without sharp sensitivity.', 6000, 60, '/src/assets/images/smile_portrait_natural_1796722633770.jpg', true),
  svc(4, 'dental-implants', 'Dental Implants', 'Implant & Surgical', 'Biocompatible titanium tooth root replacements planned via 3D CBCT imaging for lifelong stability.', 22000, 90, '/src/assets/images/dental_tech_scanner_1796722634235.jpg', true),
  svc(5, 'root-canal-treatment', 'Root Canal Treatment', 'Restorative & Endodontic', 'Single-sitting painless rotary endodontic therapy to save natural teeth and relieve severe toothache.', 3500, 60, '/src/assets/images/dental_tech_scanner_1796722634235.jpg', true),
  svc(6, 'dental-crowns-bridges', 'Dental Crowns & Bridges', 'Restorative & Endodontic', 'Metal-free zirconia and ceramic crowns engineered for natural translucency and bite strength.', 5500, 60, '/src/assets/images/smile_portrait_natural_1796722633770.jpg', false),
  svc(7, 'braces-clear-aligners', 'Braces & Clear Aligners', 'Orthodontics & Alignment', 'Custom clear aligners and self-ligating ceramic braces designed via 3D digital orthodontics.', 28000, 45, '/src/assets/images/doctor_female_ortho_1796722634611.jpg', true),
  svc(8, 'wisdom-tooth-extraction', 'Wisdom Tooth Extraction', 'Implant & Surgical', 'Minimally invasive surgical removal of impacted third molars with calm local anesthesia.', 3000, 45, '/src/assets/images/hero_dental_lounge_1796722633182.jpg', false),
  svc(9, 'pediatric-dentistry', 'Pediatric Dentistry', 'Pediatric & Family', 'Gentle, kid-friendly check-ups, fluoride varnish, and cavity prevention for growing smiles.', 600, 30, '/src/assets/images/smile_portrait_natural_1796722633770.jpg', false),
  svc(10, 'cosmetic-smile-makeover', 'Cosmetic Smile Makeover', 'Cosmetic & Aesthetic', 'Bespoke porcelain veneers, composite bonding, and digital smile design tailored to your facial symmetry.', 12000, 75, '/src/assets/images/smile_portrait_natural_1796722633770.jpg', false),
];

export const STATIC_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 1,
    patientName: 'Aarav Rawat',
    treatment: 'Clear Aligners & Scaling',
    rating: 5,
    quote: 'Having digital 3D dental scanning and orthodontic care right here in Srinagar Garhwal saved me trips down to Dehradun. Dr. Narayan explained every treatment stage clearly.',
    outcomeSummary: '10-month clear aligner alignment + ultrasonic prophylaxis',
    isPublished: true,
    isDemo: true,
  },
  {
    id: 2,
    patientName: 'Prakash Negi',
    treatment: '3D-Guided Dental Implant',
    rating: 5,
    quote: 'I visited Dr. Narayan for a molar implant and impacted wisdom tooth removal. Everything was sterilized, explained transparently, and far more comfortable than I expected.',
    outcomeSummary: 'Single-tooth titanium implant & zirconia crown',
    isPublished: true,
    isDemo: true,
  },
  {
    id: 3,
    patientName: 'Sunita Bisht',
    treatment: 'Root Canal & Ceramic Crown',
    rating: 5,
    quote: 'I came from Pauri road with severe toothache and got relief the same afternoon. Dr. Narayan completed the RCT gently and the clinic staff were very reassuring.',
    outcomeSummary: 'Single-sitting RCT & custom ceramic crown',
    isPublished: true,
    isDemo: true,
  },
];

export const STATIC_GALLERY: GalleryItem[] = [
  {
    id: 1,
    title: 'Private Clinical Operatory Suite',
    category: 'Clinic Facility',
    imageUrl: '/assets/clinic/operatory_suite.png',
    beforeSummary: '',
    afterSummary: '',
    description: 'Ergonomic treatment suite equipped with digital radiograph review and Class-B sterilization.',
    treatmentDuration: '',
    isPublished: true,
    isDemo: true,
  },
  {
    id: 2,
    title: '3D Intraoral Optical Scanner & Smile Workstation',
    category: 'Equipment',
    imageUrl: '/src/assets/images/dental_tech_scanner_1796722634235.jpg',
    beforeSummary: '',
    afterSummary: '',
    description: 'Impression-free optical 3D scanning captures sub-20-micron crown, aligner, and veneer models in minutes.',
    treatmentDuration: '',
    isPublished: true,
    isDemo: true,
  },
  {
    id: 3,
    title: 'Main Patient Sanctuary & Reception Lounge',
    category: 'Clinic Facility',
    imageUrl: '/src/assets/images/hero_dental_lounge_1796722633182.jpg',
    beforeSummary: '',
    afterSummary: '',
    description: 'Calm patient lounge in Srikot, Srinagar Garhwal designed for comfortable wait times.',
    treatmentDuration: '',
    isPublished: true,
    isDemo: true,
  },
];
