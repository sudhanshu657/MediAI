export type SpecialtyId =
  | "general-medicine"
  | "cardiology"
  | "pediatrics"
  | "orthopedics"
  | "dermatology"
  | "neurology";

export interface Specialty {
  id: SpecialtyId;
  name: string;
  description: string;
  doctorCount: number;
}

export interface DoctorProfile {
  id: string;
  name: string;
  specialty: string;
  specialtyId: SpecialtyId;
  qualification: string;
  experienceYears: number;
  rating: number;
  reviewsCount: number;
  fee: number;
  location: string;
  hospital: string;
  nextSlot: string;
  availability: ("Today" | "Tomorrow" | "This Week")[];
  consultationTypes: ("In-Clinic" | "Video")[];
  image: string;
  verified: boolean;
  bio: string;
  conditions: string[];
  education: string[];
}

export interface Testimonial {
  id: string;
  quote: string;
  name: string;
  role: string;
  rating: number;
  initials: string;
}

export const SPECIALTIES: Specialty[] = [
  {
    id: "general-medicine",
    name: "General Medicine",
    description: "Comprehensive primary care for all ages and everyday health needs.",
    doctorCount: 124,
  },
  {
    id: "cardiology",
    name: "Cardiology",
    description: "Heart & vascular care from board-certified cardiac specialists.",
    doctorCount: 68,
  },
  {
    id: "pediatrics",
    name: "Pediatrics",
    description: "Gentle, attentive healthcare tailored for infants, kids, and teens.",
    doctorCount: 92,
  },
  {
    id: "orthopedics",
    name: "Orthopedics",
    description: "Expert bone, joint, spine, and sports injury treatment.",
    doctorCount: 54,
  },
  {
    id: "dermatology",
    name: "Dermatology",
    description: "Advanced skin, hair, and nail care for healthier confidence.",
    doctorCount: 71,
  },
  {
    id: "neurology",
    name: "Neurology",
    description: "Specialized diagnosis and care for brain and nerve conditions.",
    doctorCount: 43,
  },
];

export const DOCTORS: DoctorProfile[] = [
  {
    id: "dr-sarah-jenkins",
    name: "Dr. Sarah Jenkins",
    specialty: "Cardiology",
    specialtyId: "cardiology",
    qualification: "MD, FACC — Interventional Cardiologist",
    experienceYears: 14,
    rating: 4.9,
    reviewsCount: 312,
    fee: 75,
    location: "Westside Medical Plaza, NY",
    hospital: "City Heart Institute",
    nextSlot: "Today, 2:30 PM",
    availability: ["Today", "Tomorrow", "This Week"],
    consultationTypes: ["In-Clinic", "Video"],
    image: "/doctors/dermatologist.png",
    verified: true,
    bio: "Dr. Sarah Jenkins is a board-certified cardiologist specializing in preventive cardiology, hypertension, and non-invasive heart diagnostics with over 14 years of clinical experience.",
    conditions: [
      "Hypertension",
      "Arrhythmia",
      "Coronary Artery Disease",
      "Cholesterol Management",
      "Preventive Heart Screening",
      "Chest Pain Evaluation",
    ],
    education: [
      "Fellowship in Cardiology, Johns Hopkins Hospital",
      "Residency in Internal Medicine, Mass General",
      "MD, Stanford University School of Medicine",
    ],
  },
  {
    id: "dr-marcus-vance",
    name: "Dr. Marcus Vance",
    specialty: "General Medicine",
    specialtyId: "general-medicine",
    qualification: "MBBS, MD — Internal Medicine",
    experienceYears: 11,
    rating: 4.8,
    reviewsCount: 248,
    fee: 55,
    location: "Midtown Health Center, NY",
    hospital: "Medico Primary Care",
    nextSlot: "Today, 4:00 PM",
    availability: ["Today", "This Week"],
    consultationTypes: ["In-Clinic", "Video"],
    image: "/doctors/gp.png",
    verified: true,
    bio: "Dr. Marcus Vance provides patient-centered primary care focusing on chronic disease management, preventive wellness, and rapid diagnostics for adults.",
    conditions: [
      "Annual Physicals",
      "Diabetes Management",
      "Thyroid Disorders",
      "Respiratory Infections",
      "Sleep & Fatigue",
    ],
    education: [
      "Residency in Internal Medicine, Mount Sinai",
      "MD, Columbia University Vagelos College",
    ],
  },
  {
    id: "dr-elena-rostova",
    name: "Dr. Elena Rostova",
    specialty: "Pediatrics",
    specialtyId: "pediatrics",
    qualification: "MD, FAAP — Pediatric Specialist",
    experienceYears: 10,
    rating: 4.9,
    reviewsCount: 286,
    fee: 60,
    location: "Parkview Family Clinic, NY",
    hospital: "Children's Wellness Center",
    nextSlot: "Tomorrow, 10:15 AM",
    availability: ["Tomorrow", "This Week"],
    consultationTypes: ["In-Clinic", "Video"],
    image: "/doctors/pediatrician.png",
    verified: true,
    bio: "Dr. Elena Rostova is passionate about supporting families through every stage of childhood development, from newborn care and vaccinations to adolescent wellness.",
    conditions: [
      "Newborn & Infant Care",
      "Childhood Immunizations",
      "Asthma & Allergies",
      "Growth & Nutrition",
      "Fever & Viral Infections",
    ],
    education: [
      "Residency in Pediatrics, Boston Children's Hospital",
      "MD, Yale School of Medicine",
    ],
  },
  {
    id: "dr-david-chen",
    name: "Dr. David Chen",
    specialty: "Dermatology",
    specialtyId: "dermatology",
    qualification: "MD, FAAD — Clinical Dermatologist",
    experienceYears: 9,
    rating: 4.8,
    reviewsCount: 195,
    fee: 65,
    location: "Downtown Care Pavilion, NY",
    hospital: "Metro Skin & Wellness",
    nextSlot: "Today, 5:15 PM",
    availability: ["Today", "Tomorrow", "This Week"],
    consultationTypes: ["In-Clinic", "Video"],
    image: "/doctors/gp.png",
    verified: true,
    bio: "Dr. David Chen specializes in medical and clinical dermatology, helping patients manage eczema, acne, allergies, and long-term skin health with evidence-based treatments.",
    conditions: [
      "Acne & Scarring",
      "Eczema & Psoriasis",
      "Skin Allergy Testing",
      "Hair Loss Treatment",
      "Mole & Skin Checks",
    ],
    education: [
      "Residency in Dermatology, NYU Langone Health",
      "MD, University of Pennsylvania",
    ],
  },
  {
    id: "dr-ananya-patel",
    name: "Dr. Ananya Patel",
    specialty: "Neurology",
    specialtyId: "neurology",
    qualification: "MD, DM — Consultant Neurologist",
    experienceYears: 13,
    rating: 4.9,
    reviewsCount: 221,
    fee: 85,
    location: "Upper East Medical Suite, NY",
    hospital: "NeuroCare Institute",
    nextSlot: "Tomorrow, 1:00 PM",
    availability: ["Tomorrow", "This Week"],
    consultationTypes: ["Video", "In-Clinic"],
    image: "/doctors/dermatologist.png",
    verified: true,
    bio: "Dr. Ananya Patel treats migraines, neuropathy, sleep disorders, and memory concerns using the latest diagnostic imaging and individualized care plans.",
    conditions: [
      "Migraine & Headaches",
      "Vertigo & Dizziness",
      "Peripheral Neuropathy",
      "Sleep Disorders",
      "Memory Assessment",
    ],
    education: [
      "Fellowship in Clinical Neurophysiology, Mayo Clinic",
      "MD, Harvard Medical School",
    ],
  },
  {
    id: "dr-ryan-brooks",
    name: "Dr. Ryan Brooks",
    specialty: "Orthopedics",
    specialtyId: "orthopedics",
    qualification: "MS Ortho — Sports & Joint Specialist",
    experienceYears: 12,
    rating: 4.7,
    reviewsCount: 174,
    fee: 80,
    location: "Riverside Ortho Center, NY",
    hospital: "Peak Mobility Clinic",
    nextSlot: "This Week, Fri 11:00 AM",
    availability: ["This Week"],
    consultationTypes: ["In-Clinic"],
    image: "/doctors/gp.png",
    verified: true,
    bio: "Dr. Ryan Brooks focuses on minimally invasive joint care, sports injury recovery, and back pain rehabilitation for active patients of all ages.",
    conditions: [
      "Knee & Shoulder Pain",
      "Sports Injuries",
      "Back & Neck Pain",
      "Arthritis Management",
      "Fracture Follow-Up",
    ],
    education: [
      "Fellowship in Sports Medicine, Hospital for Special Surgery",
      "MD, Cornell University",
    ],
  },
];

export const TESTIMONIALS: Testimonial[] = [
  {
    id: "t1",
    quote:
      "Booking a cardiologist took less than two minutes. The doctor reviewed my lab report ahead of the call and explained everything so clearly.",
    name: "Samantha Reed",
    role: "Verified Patient",
    rating: 5,
    initials: "SR",
  },
  {
    id: "t2",
    quote:
      "Medico made managing my family's pediatric checkups effortless. Having video consults and our prescriptions in one dashboard saves hours.",
    name: "Jordan Ellis",
    role: "Parent & Patient",
    rating: 5,
    initials: "JE",
  },
  {
    id: "t3",
    quote:
      "The doctors are attentive and on time. I even used the AI Report Analyzer right before my appointment so I knew what questions to ask.",
    name: "Priya Nair",
    role: "Verified Patient",
    rating: 5,
    initials: "PN",
  },
];

export const PLATFORM_STATS = [
  { value: "500+", label: "Verified Doctors" },
  { value: "25K+", label: "Happy Patients" },
  { value: "99%", label: "Satisfaction Rate" },
];
