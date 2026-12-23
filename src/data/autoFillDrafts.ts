import {
  type EmployeePortraitKey,
  type WorkCoverKey,
} from '../assets/mediaCatalog';
import { type ProjectStatus, type ProjectWorkRole } from '../types';

export interface DraftEmployee {
  draftId: string;
  fullName: string;
  department: string;
  designation: string;
  email: string;
  phone: string;
  location: string;
  bloodGroup: string;
  bio: string;
  imageKey: EmployeePortraitKey;
}

export interface DraftWork {
  draftId: string;
  name: string;
  description: string;
  imageKey: WorkCoverKey;
}

export interface DraftProject {
  draftId: string;
  title: string;
  workHint: string;
  assignedRole: ProjectWorkRole;
  status: ProjectStatus;
  description: string;
  imageKey: WorkCoverKey;
  teamSize: number;
}

const DRAFT_EMPLOYEES_KEY = 'si26_internal_draft_employees_v1';
const DRAFT_WORKS_KEY = 'si26_internal_draft_works_v1';
const DRAFT_PROJECTS_KEY = 'si26_internal_draft_projects_v1';

const SEED_DRAFT_EMPLOYEES: DraftEmployee[] = [
  {
    draftId: 'd-emp-01',
    fullName: 'Tanvi Deshpande',
    department: 'Field Documentation',
    designation: 'Documentation Analyst',
    email: 'tanvi.deshpande@si26.org',
    phone: '+91 98201 44102',
    location: 'Pune, Maharashtra',
    bloodGroup: 'B+',
    bio: 'Focuses on structured institutional records and evidence indexing across regional campuses.',
    imageKey: 'female_1',
  },
  {
    draftId: 'd-emp-02',
    fullName: 'Pranav Kulkarni',
    department: 'Camera Operations',
    designation: 'Visual Survey Officer',
    email: 'pranav.kulkarni@si26.org',
    phone: '+91 98112 77823',
    location: 'Nashik, Maharashtra',
    bloodGroup: 'O+',
    bio: 'Specializes in standardized campus photography and lighting verification logs.',
    imageKey: 'male_1',
  },
  {
    draftId: 'd-emp-03',
    fullName: 'Shruti Agarwal',
    department: 'Quality Review',
    designation: 'Review Coordinator',
    email: 'shruti.agarwal@si26.org',
    phone: '+91 98334 51908',
    location: 'Jaipur, Rajasthan',
    bloodGroup: 'A+',
    bio: 'Audits submitted documentation batches for completeness and compliance standards.',
    imageKey: 'female_2',
  },
  {
    draftId: 'd-emp-04',
    fullName: 'Harshvardhan Mishra',
    department: 'Institutional Liaison',
    designation: 'Institution Officer',
    email: 'harsh.mishra@si26.org',
    phone: '+91 97114 33219',
    location: 'Lucknow, Uttar Pradesh',
    bloodGroup: 'AB+',
    bio: 'Coordinates scheduling, clearance letters, and onboarding across partner institutions.',
    imageKey: 'male_2',
  },
  {
    draftId: 'd-emp-05',
    fullName: 'Nandini Subramanian',
    department: 'Data & Forms',
    designation: 'Forms Specialist',
    email: 'nandini.s@si26.org',
    phone: '+91 98401 66712',
    location: 'Chennai, Tamil Nadu',
    bloodGroup: 'O-',
    bio: 'Designs clean data-capture workflows and validates high-volume survey submissions.',
    imageKey: 'female_3',
  },
  {
    draftId: 'd-emp-06',
    fullName: 'Raghavendra Bhat',
    department: 'Field Operations',
    designation: 'Regional Field Associate',
    email: 'raghav.bhat@si26.org',
    phone: '+91 98452 29014',
    location: 'Bengaluru, Karnataka',
    bloodGroup: 'B+',
    bio: 'Leads on-site inspection schedules and real-time checklist verification.',
    imageKey: 'male_3',
  },
  {
    draftId: 'd-emp-07',
    fullName: 'Pooja Choudhary',
    department: 'Field Documentation',
    designation: 'Archival Assistant',
    email: 'pooja.choudhary@si26.org',
    phone: '+91 99280 55431',
    location: 'Udaipur, Rajasthan',
    bloodGroup: 'A-',
    bio: 'Manages digital file naming standards and scanned document cataloging.',
    imageKey: 'female_4',
  },
  {
    draftId: 'd-emp-08',
    fullName: 'Devansh Saxena',
    department: 'Camera Operations',
    designation: 'Media Capture Specialist',
    email: 'devansh.saxena@si26.org',
    phone: '+91 98180 61249',
    location: 'Noida, Uttar Pradesh',
    bloodGroup: 'O+',
    bio: 'Captures lab, library, and infrastructure walkthrough media for review panels.',
    imageKey: 'male_4',
  },
  {
    draftId: 'd-emp-09',
    fullName: 'Ritika Sen',
    department: 'Quality Review',
    designation: 'Compliance Reviewer',
    email: 'ritika.sen@si26.org',
    phone: '+91 98300 41785',
    location: 'Kolkata, West Bengal',
    bloodGroup: 'B-',
    bio: 'Performs cross-verification checks between uploaded forms and field photographs.',
    imageKey: 'female_5',
  },
  {
    draftId: 'd-emp-10',
    fullName: 'Mayank Trivedi',
    department: 'Data & Forms',
    designation: 'Data Verification Analyst',
    email: 'mayank.trivedi@si26.org',
    phone: '+91 98250 74190',
    location: 'Ahmedabad, Gujarat',
    bloodGroup: 'A+',
    bio: 'Reconciles institutional inventory sheets with submitted digital forms.',
    imageKey: 'male_5',
  },
  {
    draftId: 'd-emp-11',
    fullName: 'Aishwarya Pillai',
    department: 'Institutional Liaison',
    designation: 'Campus Coordinator',
    email: 'aishwarya.pillai@si26.org',
    phone: '+91 98470 88213',
    location: 'Kochi, Kerala',
    bloodGroup: 'O+',
    bio: 'Facilitates smooth communication between visiting survey teams and college offices.',
    imageKey: 'female_6',
  },
  {
    draftId: 'd-emp-12',
    fullName: 'Kunal Rathore',
    department: 'Field Operations',
    designation: 'Survey Executive',
    email: 'kunal.rathore@si26.org',
    phone: '+91 98290 60452',
    location: 'Jodhpur, Rajasthan',
    bloodGroup: 'AB+',
    bio: 'Handles on-ground logistics, equipment tracking, and daily site sign-offs.',
    imageKey: 'male_6',
  },
  {
    draftId: 'd-emp-13',
    fullName: 'Sanya Malhotra',
    department: 'Field Documentation',
    designation: 'Records Specialist',
    email: 'sanya.malhotra@si26.org',
    phone: '+91 98103 91827',
    location: 'Gurugram, Haryana',
    bloodGroup: 'B+',
    bio: 'Maintains version-controlled compliance packs and supporting annexures.',
    imageKey: 'female_7',
  },
  {
    draftId: 'd-emp-14',
    fullName: 'Varun Nambiar',
    department: 'Camera Operations',
    designation: 'Field Videographer',
    email: 'varun.nambiar@si26.org',
    phone: '+91 98455 37619',
    location: 'Mysuru, Karnataka',
    bloodGroup: 'O+',
    bio: 'Produces clear high-resolution walkthrough footage for remote committee audits.',
    imageKey: 'male_7',
  },
  {
    draftId: 'd-emp-15',
    fullName: 'Bhavna Joshi',
    department: 'Data & Forms',
    designation: 'Entry Coordinator',
    email: 'bhavna.joshi@si26.org',
    phone: '+91 98220 45890',
    location: 'Nagpur, Maharashtra',
    bloodGroup: 'A+',
    bio: 'Monitors form submission turnaround and resolves missing-field flags quickly.',
    imageKey: 'female_1',
  },
  {
    draftId: 'd-emp-16',
    fullName: 'Tushar Verma',
    department: 'Quality Review',
    designation: 'Audit Associate',
    email: 'tushar.verma@si26.org',
    phone: '+91 98711 24903',
    location: 'Chandigarh',
    bloodGroup: 'O+',
    bio: 'Reviews final inspection dossiers before sign-off and archival submission.',
    imageKey: 'male_8',
  },
  {
    draftId: 'd-emp-17',
    fullName: 'Meghna Reddy',
    department: 'Institutional Liaison',
    designation: 'Partner Relations Executive',
    email: 'meghna.reddy@si26.org',
    phone: '+91 98490 51274',
    location: 'Hyderabad, Telangana',
    bloodGroup: 'B+',
    bio: 'Supports institutional head offices during pre-visit documentation preparation.',
    imageKey: 'female_2',
  },
  {
    draftId: 'd-emp-18',
    fullName: 'Saurabh Tiwari',
    department: 'Field Operations',
    designation: 'Field Logistics Lead',
    email: 'saurabh.tiwari@si26.org',
    phone: '+91 98260 63814',
    location: 'Bhopal, Madhya Pradesh',
    bloodGroup: 'A+',
    bio: 'Schedules multi-city team visits and coordinates backup survey equipment.',
    imageKey: 'male_1',
  },
  {
    draftId: 'd-emp-19',
    fullName: 'Kritika Bansal',
    department: 'Field Documentation',
    designation: 'Document Verification Officer',
    email: 'kritika.bansal@si26.org',
    phone: '+91 98140 72356',
    location: 'Ludhiana, Punjab',
    bloodGroup: 'AB-',
    bio: 'Cross-checks accreditation certificates and official affiliation letters.',
    imageKey: 'female_3',
  },
  {
    draftId: 'd-emp-20',
    fullName: 'Akash Shetty',
    department: 'Camera Operations',
    designation: 'Technical Camera Lead',
    email: 'akash.shetty@si26.org',
    phone: '+91 98440 19864',
    location: 'Mangaluru, Karnataka',
    bloodGroup: 'O+',
    bio: 'Calibrates camera gear and oversees outdoor campus imaging quality.',
    imageKey: 'male_2',
  },
  {
    draftId: 'd-emp-21',
    fullName: 'Radhika Gokhale',
    department: 'Quality Review',
    designation: 'Senior Review Analyst',
    email: 'radhika.gokhale@si26.org',
    phone: '+91 98231 50477',
    location: 'Thane, Maharashtra',
    bloodGroup: 'B+',
    bio: 'Evaluates batch consistency and compiles concise post-audit summary notes.',
    imageKey: 'female_4',
  },
  {
    draftId: 'd-emp-22',
    fullName: 'Nikhilesh Panda',
    department: 'Data & Forms',
    designation: 'Survey Operations Analyst',
    email: 'nikhilesh.panda@si26.org',
    phone: '+91 94370 62811',
    location: 'Bhubaneswar, Odisha',
    bloodGroup: 'A+',
    bio: 'Maintains response tracking tables and automates validation summaries.',
    imageKey: 'male_3',
  },
  {
    draftId: 'd-emp-23',
    fullName: 'Zoya Khan',
    department: 'Institutional Liaison',
    designation: 'Outreach Coordinator',
    email: 'zoya.khan@si26.org',
    phone: '+91 98209 34671',
    location: 'Mumbai, Maharashtra',
    bloodGroup: 'O+',
    bio: 'Coordinates scheduling confirmations and follow-up calls with campus principals.',
    imageKey: 'female_5',
  },
  {
    draftId: 'd-emp-24',
    fullName: 'Yashwant Rao',
    department: 'Field Operations',
    designation: 'Inspection Support Officer',
    email: 'yashwant.rao@si26.org',
    phone: '+91 98480 41925',
    location: 'Visakhapatnam, Andhra Pradesh',
    bloodGroup: 'B+',
    bio: 'Assists visiting teams with site mapping, attendance sheets, and daily logs.',
    imageKey: 'male_4',
  },
];

const SEED_DRAFT_WORKS: DraftWork[] = [
  {
    draftId: 'd-work-01',
    name: 'Campus Gate Imaging',
    description: 'Standardized daylight photography of main entrance gates and signage.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-02',
    name: 'Lab Equipment Inventory',
    description: 'Room-by-room verification and log sheet capture for academic laboratories.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-03',
    name: 'Library Archive Scan',
    description: 'Digitization of accession registers, seating capacity proofs, and floorplans.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-04',
    name: 'Classroom Walkthrough Video',
    description: 'Continuous wide-angle walkthrough clip capturing ventilation, seating, and lighting.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-05',
    name: 'Faculty Roster Check',
    description: 'Cross-verification of staff appointment letters against submitted digital forms.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-06',
    name: 'Fire Safety Audit',
    description: 'Visual confirmation of extinguishers, exit signage, and valid safety certificates.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-07',
    name: 'Hostel Facility Review',
    description: 'Inspection of dining halls, common rooms, water filters, and security logs.',
    imageKey: 'review_studio',
  },
  {
    draftId: 'd-work-08',
    name: 'Affiliation Certificate Pack',
    description: 'Collection and indexing of board approval and renewal documents.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-09',
    name: 'Sports Ground Survey',
    description: 'Panoramic photo documentation of outdoor courts, tracks, and equipment rooms.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-10',
    name: 'Computer Lab Verification',
    description: 'Count and photo check of active workstations, network racks, and power backup.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-11',
    name: 'Principal Briefing Notes',
    description: 'Structured summary form capturing institutional leadership updates and schedule.',
    imageKey: 'review_studio',
  },
  {
    draftId: 'd-work-12',
    name: 'Accessibility Ramp Check',
    description: 'Verification of ramps, handrails, lift access, and barrier-free washrooms.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-13',
    name: 'Fee Structure Validation',
    description: 'Reconciliation of published fee schedules against submitted institution forms.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-14',
    name: 'Sanitation Inspection Log',
    description: 'Checklist review of washroom maintenance records and drinking water testing.',
    imageKey: 'review_studio',
  },
  {
    draftId: 'd-work-15',
    name: 'Transport Fleet Register',
    description: 'Verification of bus fitness certificates, GPS logs, and driver records.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-16',
    name: 'Auditorium Media Check',
    description: 'Audio-visual capture of seating layout, stage lighting, and emergency exits.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-17',
    name: 'Student Attendance Audit',
    description: 'Sampling and reconciliation of monthly register summaries across departments.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-18',
    name: 'Solar & Power Check',
    description: 'Inspection of backup generators, inverter rooms, and solar panel meters.',
    imageKey: 'field_survey',
  },
  {
    draftId: 'd-work-19',
    name: 'Committee Sign-Off Review',
    description: 'Final panel verification of flagged items prior to institutional approval.',
    imageKey: 'review_studio',
  },
  {
    draftId: 'd-work-20',
    name: 'Land Lease Document Check',
    description: 'Verification of registered site deeds, survey numbers, and building plans.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-21',
    name: 'Medical Room Readiness',
    description: 'Photo and checklist verification of first-aid supplies and infirmary logbook.',
    imageKey: 'review_studio',
  },
  {
    draftId: 'd-work-22',
    name: 'Digital Portal Intake',
    description: 'Initial intake verification ensuring all uploaded fields match source records.',
    imageKey: 'docs_archive',
  },
  {
    draftId: 'd-work-23',
    name: 'Canteen Hygiene Review',
    description: 'Inspection of kitchen ventilation, storage labeling, and FSSAI certificate.',
    imageKey: 'review_studio',
  },
  {
    draftId: 'd-work-24',
    name: 'Annual Report Compilation',
    description: 'Consolidating verified photographs, notes, and forms into one final dossier.',
    imageKey: 'review_studio',
  },
];

const SEED_DRAFT_PROJECTS: DraftProject[] = [
  {
    draftId: 'd-proj-01',
    title: 'North Zone Audit Batch',
    workHint: 'Campus Gate Imaging',
    assignedRole: 'Camera',
    status: 'Active',
    description: 'Daylight entrance, courtyard, and laboratory imaging across North Zone campuses.',
    imageKey: 'field_survey',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-02',
    title: 'West Region Records Drive',
    workHint: 'Affiliation Certificate Pack',
    assignedRole: 'Documents',
    status: 'Active',
    description: 'Collect and verify accreditation certificates and land deeds for western colleges.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-03',
    title: 'South Campus Intake Wave',
    workHint: 'Digital Portal Intake',
    assignedRole: 'Form',
    status: 'Planned',
    description: 'Standardize institution profile forms and faculty rosters before on-site review.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-04',
    title: 'East Zone Compliance Check',
    workHint: 'Committee Sign-Off Review',
    assignedRole: 'Review',
    status: 'Active',
    description: 'Complete second-pass review of uploaded media packs and safety checklists.',
    imageKey: 'review_studio',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-05',
    title: 'Central College Onboarding',
    workHint: 'Principal Briefing Notes',
    assignedRole: 'Institution',
    status: 'Active',
    description: 'Schedule inspection windows and capture leadership confirmations across Central Zone.',
    imageKey: 'review_studio',
    teamSize: 1,
  },
  {
    draftId: 'd-proj-06',
    title: 'Metro Lab Verification',
    workHint: 'Computer Lab Verification',
    assignedRole: 'Camera',
    status: 'Active',
    description: 'Photo log of computer labs, server racks, and backup power units.',
    imageKey: 'field_survey',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-07',
    title: 'Library Modernization Pack',
    workHint: 'Library Archive Scan',
    assignedRole: 'Documents',
    status: 'Planned',
    description: 'Scan reading room plans, book inventory totals, and digital journal licenses.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-08',
    title: 'Safety Inspection Series',
    workHint: 'Fire Safety Audit',
    assignedRole: 'Camera',
    status: 'Active',
    description: 'Document fire extinguishers, evacuation signage, and certified alarm panels.',
    imageKey: 'field_survey',
    teamSize: 3,
  },
  {
    draftId: 'd-proj-09',
    title: 'Hostel Standards Review',
    workHint: 'Hostel Facility Review',
    assignedRole: 'Review',
    status: 'On Hold',
    description: 'Verify residential wing capacity, kitchen hygiene, and warden attendance logs.',
    imageKey: 'review_studio',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-10',
    title: 'Faculty Data Reconciliation',
    workHint: 'Faculty Roster Check',
    assignedRole: 'Form',
    status: 'Active',
    description: 'Match payroll rosters against submitted digital faculty qualification forms.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-11',
    title: 'Accessibility Survey 2026',
    workHint: 'Accessibility Ramp Check',
    assignedRole: 'Camera',
    status: 'Active',
    description: 'Verify barrier-free entrances, elevators, and signage across assigned sites.',
    imageKey: 'field_survey',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-12',
    title: 'Coastal Institutions Batch',
    workHint: 'Principal Briefing Notes',
    assignedRole: 'Institution',
    status: 'Planned',
    description: 'Pre-visit institutional coordination for coastal district partner colleges.',
    imageKey: 'review_studio',
    teamSize: 1,
  },
  {
    draftId: 'd-proj-13',
    title: 'Annual Fee Audit Batch',
    workHint: 'Fee Structure Validation',
    assignedRole: 'Documents',
    status: 'Completed',
    description: 'Validate published tuition tables and scholarship approvals for the cycle.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-14',
    title: 'Sports Complex Media Run',
    workHint: 'Sports Ground Survey',
    assignedRole: 'Camera',
    status: 'Active',
    description: 'Capture wide-angle outdoor track, court, and locker facility visuals.',
    imageKey: 'field_survey',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-15',
    title: 'Fleet Fitness Archive',
    workHint: 'Transport Fleet Register',
    assignedRole: 'Documents',
    status: 'Active',
    description: 'Compile vehicle insurance, route maps, and valid safety permits.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-16',
    title: 'Quarterly Quality Sweep',
    workHint: 'Committee Sign-Off Review',
    assignedRole: 'Review',
    status: 'Active',
    description: 'Final panel scoring of resolved discrepancies across open institutional files.',
    imageKey: 'review_studio',
    teamSize: 3,
  },
  {
    draftId: 'd-proj-17',
    title: 'Power & Energy Check',
    workHint: 'Solar & Power Check',
    assignedRole: 'Camera',
    status: 'Planned',
    description: 'Verify rooftop solar installations, inverter logs, and backup DG capacity.',
    imageKey: 'field_survey',
    teamSize: 1,
  },
  {
    draftId: 'd-proj-18',
    title: 'Attendance Compliance Wave',
    workHint: 'Student Attendance Audit',
    assignedRole: 'Form',
    status: 'Active',
    description: 'Submit standardized monthly attendance verification sheets across departments.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-19',
    title: 'Campus Health Check Batch',
    workHint: 'Medical Room Readiness',
    assignedRole: 'Review',
    status: 'Planned',
    description: 'Check infirmary equipment checklists, emergency contacts, and nurse rosters.',
    imageKey: 'review_studio',
    teamSize: 1,
  },
  {
    draftId: 'd-proj-20',
    title: 'Deed Verification Cycle',
    workHint: 'Land Lease Document Check',
    assignedRole: 'Documents',
    status: 'Active',
    description: 'Confirm registered ownership papers and sanctioned building blueprints.',
    imageKey: 'docs_archive',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-21',
    title: 'Auditorium Inspection Run',
    workHint: 'Auditorium Media Check',
    assignedRole: 'Camera',
    status: 'Completed',
    description: 'Document hall acoustics, seating rows, lighting rigs, and exit doors.',
    imageKey: 'field_survey',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-22',
    title: 'Partner Follow-Up Cycle',
    workHint: 'Principal Briefing Notes',
    assignedRole: 'Institution',
    status: 'Active',
    description: 'Confirm final pending annexures with institutional nodal officers.',
    imageKey: 'review_studio',
    teamSize: 1,
  },
  {
    draftId: 'd-proj-23',
    title: 'Hygiene Certification Review',
    workHint: 'Canteen Hygiene Review',
    assignedRole: 'Review',
    status: 'Active',
    description: 'Verify food safety certificates, kitchen cleanliness, and water test logs.',
    imageKey: 'review_studio',
    teamSize: 2,
  },
  {
    draftId: 'd-proj-24',
    title: 'Year-End Dossier Pack',
    workHint: 'Annual Report Compilation',
    assignedRole: 'Form',
    status: 'Planned',
    description: 'Bundle approved site forms, media summaries, and executive sign-off notes.',
    imageKey: 'docs_archive',
    teamSize: 3,
  },
];

function readDraftPool<T>(key: string, seed: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      localStorage.setItem(key, JSON.stringify(seed));
      return [...seed];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [...seed];
    }
    return parsed as T[];
  } catch {
    return [...seed];
  }
}

function writeDraftPool<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function getNextDraftEmployee(
  existingNames: string[],
  excludeDraftIds: string[] = [],
): DraftEmployee | null {
  const pool = readDraftPool(DRAFT_EMPLOYEES_KEY, SEED_DRAFT_EMPLOYEES);
  if (pool.length === 0) return null;
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const excluded = new Set(excludeDraftIds);

  const preferred = pool.find(
    (item) => !excluded.has(item.draftId) && !taken.has(item.fullName.toLowerCase()),
  );
  if (preferred) return preferred;

  const fallbackUnused = pool.find((item) => !taken.has(item.fullName.toLowerCase()));
  if (fallbackUnused) return fallbackUnused;

  return pool.find((item) => !excluded.has(item.draftId)) ?? pool[0] ?? null;
}

export function consumeDraftEmployee(draftId: string): void {
  if (!draftId) return;
  const pool = readDraftPool(DRAFT_EMPLOYEES_KEY, SEED_DRAFT_EMPLOYEES);
  const next = pool.filter((item) => item.draftId !== draftId);
  writeDraftPool(DRAFT_EMPLOYEES_KEY, next);
}

export function getNextDraftWork(
  existingWorkNames: string[],
  excludeDraftIds: string[] = [],
): DraftWork | null {
  const pool = readDraftPool(DRAFT_WORKS_KEY, SEED_DRAFT_WORKS);
  if (pool.length === 0) return null;
  const taken = new Set(existingWorkNames.map((n) => n.trim().toLowerCase()));
  const excluded = new Set(excludeDraftIds);

  const preferred = pool.find(
    (item) => !excluded.has(item.draftId) && !taken.has(item.name.toLowerCase()),
  );
  if (preferred) return preferred;

  const fallbackUnused = pool.find((item) => !taken.has(item.name.toLowerCase()));
  if (fallbackUnused) return fallbackUnused;

  return pool.find((item) => !excluded.has(item.draftId)) ?? pool[0] ?? null;
}

export function consumeDraftWork(draftId: string): void {
  if (!draftId) return;
  const pool = readDraftPool(DRAFT_WORKS_KEY, SEED_DRAFT_WORKS);
  const next = pool.filter((item) => item.draftId !== draftId);
  writeDraftPool(DRAFT_WORKS_KEY, next);
}

export function getNextDraftProject(
  excludeDraftIds: string[] = [],
): DraftProject | null {
  const pool = readDraftPool(DRAFT_PROJECTS_KEY, SEED_DRAFT_PROJECTS);
  if (pool.length === 0) return null;
  const excluded = new Set(excludeDraftIds);
  return pool.find((item) => !excluded.has(item.draftId)) ?? pool[0] ?? null;
}

export function consumeDraftProject(draftId: string): void {
  if (!draftId) return;
  const pool = readDraftPool(DRAFT_PROJECTS_KEY, SEED_DRAFT_PROJECTS);
  const next = pool.filter((item) => item.draftId !== draftId);
  writeDraftPool(DRAFT_PROJECTS_KEY, next);
}
