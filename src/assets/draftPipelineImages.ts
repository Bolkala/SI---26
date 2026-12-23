import draftDocAadhar from './images/draft_doc_aadhar_1797788441994.jpg';
import draftDocMarksheet from './images/draft_doc_marksheet_1797788445100.jpg';
import draftDocPan from './images/draft_doc_pan_1797788446367.jpg';
import draftDocSchoolCert from './images/draft_doc_school_cert_1797788445832.jpg';
import draftStudent01 from './images/draft_student_01_1797788424115.jpg';
import draftStudent02 from './images/draft_student_02_1797788424357.jpg';
import draftStudent03 from './images/draft_student_03_1797788427097.jpg';
import draftStudent04 from './images/draft_student_04_1797788424727.jpg';
import draftStudent05 from './images/draft_student_05_1797788427246.jpg';
import draftStudent06 from './images/draft_student_06_1797788426614.jpg';
import emp01 from './images/emp_01_aarav_1797780142319.jpg';
import emp02 from './images/emp_02_ananya_1797780141632.jpg';
import emp03 from './images/emp_03_rohan_1797780142067.jpg';
import emp04 from './images/emp_04_priya_1797780143045.jpg';
import emp05 from './images/emp_05_vikram_1797780141911.jpg';
import emp06 from './images/emp_06_meera_1797780161620.jpg';
import emp07 from './images/emp_07_arjun_1797780160051.jpg';
import emp08 from './images/emp_08_kavya_1797780162168.jpg';
import emp09 from './images/emp_09_siddharth_1797780162545.jpg';
import emp10 from './images/emp_10_divya_1797780162973.jpg';
import emp11 from './images/emp_11_aditya_1797780181651.jpg';
import emp12 from './images/emp_12_sneha_1797780183579.jpg';
import emp13 from './images/emp_13_karthik_1797780183327.jpg';
import emp14 from './images/emp_14_ishita_1797780183268.jpg';
import emp15 from './images/emp_15_nikhil_1797780183152.jpg';
import hr1 from './images/hr_1_portrait_1797778493990.jpg';
import hr2 from './images/hr_2_portrait_1797778492342.jpg';
import hr3 from './images/hr_3_portrait_1797778494022.jpg';
import hr4 from './images/hr_4_portrait_1797778494196.jpg';
import coverDocs from './images/work_docs_archive_1797780347929.jpg';
import coverField from './images/work_field_survey_1797780344883.jpg';
import coverReview from './images/work_review_studio_1797780346116.jpg';

export type DocumentSlotKey = 'aadhar' | 'marksheet' | 'pan' | 'schoolCert';

/** 32 bundled AI-generated draft images (zero paid runtime API cost). */
export const DRAFT_IMAGE_LIBRARY: string[] = [
  draftStudent01,
  draftStudent02,
  draftStudent03,
  draftStudent04,
  draftStudent05,
  draftStudent06,
  emp01,
  emp02,
  emp03,
  emp04,
  emp05,
  emp06,
  emp07,
  emp08,
  emp09,
  emp10,
  emp11,
  emp12,
  emp13,
  emp14,
  emp15,
  hr1,
  hr2,
  hr3,
  hr4,
  draftDocAadhar,
  draftDocMarksheet,
  draftDocPan,
  draftDocSchoolCert,
  coverField,
  coverDocs,
  coverReview,
];

export const DRAFT_PORTRAIT_LIST: string[] = DRAFT_IMAGE_LIBRARY.slice(0, 25);

const DOCUMENT_SAMPLE_MAP: Record<DocumentSlotKey, string[]> = {
  aadhar: [draftDocAadhar, draftDocPan, coverDocs],
  marksheet: [draftDocMarksheet, draftDocSchoolCert, coverDocs],
  pan: [draftDocPan, draftDocAadhar, coverReview],
  schoolCert: [draftDocSchoolCert, draftDocMarksheet, coverDocs],
};

export function getDraftCameraPhoto(indexHint: number): string {
  return DRAFT_PORTRAIT_LIST[Math.abs(indexHint) % DRAFT_PORTRAIT_LIST.length];
}

export function getDraftDocumentPhoto(slot: DocumentSlotKey, indexHint = 0): string {
  const pool = DOCUMENT_SAMPLE_MAP[slot];
  return pool[Math.abs(indexHint) % pool.length];
}

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export interface ApplicantFormData {
  fullName: string;
  guardianName: string;
  schoolName: string;
  age: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  category: 'General' | 'OBC' | 'SC' | 'ST' | 'EWS';
  state: string;
  city: string;
  phone: string;
  email: string;
  address: string;
  examCenter: string;
  // Survey questions
  bloodGroup?: string;
  currentClass?: string;
  preferredLanguage?: string;
  guardianPhone?: string;
  annualIncome?: string;
  hasInternet?: string;
  deviceAvailable?: string;
  transportMode?: string;
  scholarshipStatus?: string;
  healthIssue?: string;
  careerGoal?: string;
  surveyRemarks?: string;
}

const MALE_NAMES = [
  'Aarav Kulkarni',
  'Vivaan Sharma',
  'Aditya Nair',
  'Kabir Verma',
  'Reyansh Gupta',
  'Arjun Patel',
  'Rohan Deshmukh',
  'Karan Malhotra',
  'Devansh Joshi',
  'Samarth Rao',
];

const FEMALE_NAMES = [
  'Diya Banerjee',
  'Ananya Iyer',
  'Saanvi Reddy',
  'Aadhya Menon',
  'Kiara Kapoor',
  'Ishita Choudhary',
  'Meera Saxena',
  'Riya Chatterjee',
  'Tanvi Joshi',
  'Nandini Bose',
];

const GUARDIAN_NAMES = [
  'Rajeshwar Rao',
  'Suresh Kumar',
  'Prakash Sharma',
  'Mahesh Kulkarni',
  'Ashok Verma',
  'Dinesh Patel',
  'Ramesh Nair',
  'Sanjay Gupta',
  'Vinod Deshmukh',
  'Harish Malhotra',
];

const SCHOOLS = [
  'Delhi Public Academy, Sector 14',
  'St. Xavier Senior Secondary School',
  'Kendriya Vidyalaya Central Campus',
  'National Heritage Public School',
  'Modern Vidya Mandir High School',
  'Saraswati Shiksha Niketan',
  'Royal Oak Collegiate School',
  'Greenfield International Academy',
  'Tagore Memorial Senior School',
  'Vidya Bhawan Secondary School',
];

const CITIES_BY_STATE: { state: string; city: string; center: string }[] = [
  { state: 'Maharashtra', city: 'Pune', center: 'SI - 26 Regional Hall, Shivajinagar, Pune' },
  { state: 'Karnataka', city: 'Bengaluru', center: 'SI - 26 Assessment Centre, Indiranagar, Bengaluru' },
  { state: 'Delhi', city: 'New Delhi', center: 'SI - 26 Examination Block, Connaught Place, Delhi' },
  { state: 'Tamil Nadu', city: 'Chennai', center: 'SI - 26 North Pavilion, Adyar, Chennai' },
  { state: 'West Bengal', city: 'Kolkata', center: 'SI - 26 Heritage Centre, Salt Lake, Kolkata' },
  { state: 'Rajasthan', city: 'Jaipur', center: 'SI - 26 Academic Wing, Malviya Nagar, Jaipur' },
  { state: 'Gujarat', city: 'Ahmedabad', center: 'SI - 26 Main Hall, Navrangpura, Ahmedabad' },
  { state: 'Uttar Pradesh', city: 'Lucknow', center: 'SI - 26 City Centre, Gomti Nagar, Lucknow' },
  { state: 'Telangana', city: 'Hyderabad', center: 'SI - 26 Tech Campus, Madhapur, Hyderabad' },
  { state: 'Kerala', city: 'Kochi', center: 'SI - 26 South Wing, Kakkanad, Kochi' },
];

const CATEGORIES: ApplicantFormData['category'][] = ['General', 'OBC', 'SC', 'ST', 'EWS'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;
const CLASSES = ['Class 10', 'Class 11', 'Class 12', 'Undergraduate', 'Diploma'] as const;
const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Marathi', 'Tamil', 'Telugu', 'Kannada', 'Malayalam'] as const;
const INCOMES = ['Below ₹1L', '₹1L – ₹3L', '₹3L – ₹6L', '₹6L – ₹10L', 'Above ₹10L'] as const;
const DEVICES = ['Smartphone', 'Laptop', 'Tablet', 'Desktop', 'Shared Device'] as const;
const TRANSPORTS = ['Bus', 'Bicycle', 'Walk', 'Metro', 'Two-Wheeler'] as const;
const SCHOLARSHIPS = ['Applied', 'Receiving', 'Not Applied'] as const;
const HEALTH_OPTIONS = ['None', 'Wears Specs', 'Mild Asthma', 'Seasonal Allergy'] as const;
const CAREER_GOALS = ['Engineering', 'Medicine', 'Civil Services', 'Teaching', 'Design', 'Commerce', 'Data Science'] as const;
const REMARKS = [
  'Needs morning exam slot if available.',
  'Regular attendance and active in science club.',
  'Requested bilingual question paper.',
  'First generation college applicant.',
  'Strong academic record in mathematics.',
] as const;

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateRandomApplicantData(): ApplicantFormData {
  const isFemale = Math.random() > 0.5;
  const fullName = pickRandom(isFemale ? FEMALE_NAMES : MALE_NAMES);
  const guardianName = pickRandom(GUARDIAN_NAMES);
  const loc = pickRandom(CITIES_BY_STATE);
  const ageNum = 16 + Math.floor(Math.random() * 8);
  const birthYear = new Date().getFullYear() - ageNum;
  const birthMonth = String(1 + Math.floor(Math.random() * 12)).padStart(2, '0');
  const birthDay = String(1 + Math.floor(Math.random() * 28)).padStart(2, '0');
  const phoneSuffix = String(10000000 + Math.floor(Math.random() * 89999999));
  const guardianSuffix = String(10000000 + Math.floor(Math.random() * 89999999));
  const emailBase = fullName.toLowerCase().replace(/[^a-z]+/g, '.');
  const houseNo = 12 + Math.floor(Math.random() * 180);

  return {
    fullName,
    guardianName,
    schoolName: pickRandom(SCHOOLS),
    age: String(ageNum),
    dob: `${birthYear}-${birthMonth}-${birthDay}`,
    gender: isFemale ? 'Female' : 'Male',
    category: pickRandom(CATEGORIES),
    state: loc.state,
    city: loc.city,
    phone: `+91 98${phoneSuffix.slice(0, 8)}`,
    email: `${emailBase}${10 + Math.floor(Math.random() * 89)}@example.in`,
    address: `${houseNo}, Park Avenue Road, ${loc.city}, ${loc.state}`,
    examCenter: loc.center,
    bloodGroup: pickRandom(BLOOD_GROUPS),
    currentClass: pickRandom(CLASSES),
    preferredLanguage: pickRandom(LANGUAGES),
    guardianPhone: `+91 97${guardianSuffix.slice(0, 8)}`,
    annualIncome: pickRandom(INCOMES),
    hasInternet: Math.random() > 0.15 ? 'Yes' : 'No',
    deviceAvailable: pickRandom(DEVICES),
    transportMode: pickRandom(TRANSPORTS),
    scholarshipStatus: pickRandom(SCHOLARSHIPS),
    healthIssue: pickRandom(HEALTH_OPTIONS),
    careerGoal: pickRandom(CAREER_GOALS),
    surveyRemarks: pickRandom(REMARKS),
  };
}

const DRAFT_QUEUE_STORAGE_KEY = 'si26_draft_queue_v1';

interface DraftQueueState {
  usedPortraits: number[];
  usedApplicants: number[];
  usedDocs: Record<DocumentSlotKey, number[]>;
}

const DRAFT_APPLICANT_POOL: ApplicantFormData[] = (() => {
  const total = 20;
  const list: ApplicantFormData[] = [];
  for (let i = 0; i < total; i += 1) {
    const isFemale = i % 2 === 1;
    const fullName = (isFemale ? FEMALE_NAMES : MALE_NAMES)[
      Math.floor(i / 2) % FEMALE_NAMES.length
    ];
    const guardianName = GUARDIAN_NAMES[i % GUARDIAN_NAMES.length];
    const loc = CITIES_BY_STATE[i % CITIES_BY_STATE.length];
    const ageNum = 16 + (i % 7);
    const birthYear = new Date().getFullYear() - ageNum;
    const birthMonth = String((i % 12) + 1).padStart(2, '0');
    const birthDay = String(((i * 3) % 27) + 1).padStart(2, '0');
    const emailBase = fullName.toLowerCase().replace(/[^a-z]+/g, '.');
    list.push({
      fullName,
      guardianName,
      schoolName: SCHOOLS[i % SCHOOLS.length],
      age: String(ageNum),
      dob: `${birthYear}-${birthMonth}-${birthDay}`,
      gender: isFemale ? 'Female' : 'Male',
      category: CATEGORIES[i % CATEGORIES.length],
      state: loc.state,
      city: loc.city,
      phone: `+91 98${String(10000000 + i * 314159).slice(0, 8)}`,
      email: `${emailBase}${11 + i}@example.in`,
      address: `${14 + i * 7}, Park Avenue Road, ${loc.city}, ${loc.state}`,
      examCenter: loc.center,
      bloodGroup: BLOOD_GROUPS[i % BLOOD_GROUPS.length],
      currentClass: CLASSES[i % CLASSES.length],
      preferredLanguage: LANGUAGES[i % LANGUAGES.length],
      guardianPhone: `+91 97${String(20000000 + i * 271828).slice(0, 8)}`,
      annualIncome: INCOMES[i % INCOMES.length],
      hasInternet: i % 6 === 0 ? 'No' : 'Yes',
      deviceAvailable: DEVICES[i % DEVICES.length],
      transportMode: TRANSPORTS[i % TRANSPORTS.length],
      scholarshipStatus: SCHOLARSHIPS[i % SCHOLARSHIPS.length],
      healthIssue: HEALTH_OPTIONS[i % HEALTH_OPTIONS.length],
      careerGoal: CAREER_GOALS[i % CAREER_GOALS.length],
      surveyRemarks: REMARKS[i % REMARKS.length],
    });
  }
  return list;
})();

function emptyDraftQueue(): DraftQueueState {
  return {
    usedPortraits: [],
    usedApplicants: [],
    usedDocs: {
      aadhar: [],
      marksheet: [],
      pan: [],
      schoolCert: [],
    },
  };
}

function readDraftQueue(): DraftQueueState {
  try {
    const raw = localStorage.getItem(DRAFT_QUEUE_STORAGE_KEY);
    if (!raw) return emptyDraftQueue();
    const parsed = JSON.parse(raw) as Partial<DraftQueueState>;
    return {
      usedPortraits: Array.isArray(parsed.usedPortraits) ? parsed.usedPortraits : [],
      usedApplicants: Array.isArray(parsed.usedApplicants) ? parsed.usedApplicants : [],
      usedDocs: {
        aadhar: Array.isArray(parsed.usedDocs?.aadhar) ? parsed.usedDocs.aadhar : [],
        marksheet: Array.isArray(parsed.usedDocs?.marksheet) ? parsed.usedDocs.marksheet : [],
        pan: Array.isArray(parsed.usedDocs?.pan) ? parsed.usedDocs.pan : [],
        schoolCert: Array.isArray(parsed.usedDocs?.schoolCert) ? parsed.usedDocs.schoolCert : [],
      },
    };
  } catch {
    return emptyDraftQueue();
  }
}

function writeDraftQueue(state: DraftQueueState): void {
  try {
    localStorage.setItem(DRAFT_QUEUE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function consumeNextDraftPortrait(): {
  url: string;
  draftKey: string;
  fileName: string;
  remaining: number;
  exhausted: boolean;
} {
  const state = readDraftQueue();
  const used = new Set(state.usedPortraits);
  const nextIdx = DRAFT_PORTRAIT_LIST.findIndex((_, idx) => !used.has(idx));
  if (nextIdx === -1) {
    return { url: '', draftKey: '', fileName: '', remaining: 0, exhausted: true };
  }
  state.usedPortraits.push(nextIdx);
  writeDraftQueue(state);
  const padded = String(nextIdx + 1).padStart(2, '0');
  return {
    url: DRAFT_PORTRAIT_LIST[nextIdx],
    draftKey: `portrait-${nextIdx + 1}`,
    fileName: `draft_portrait_${padded}.jpg`,
    remaining: Math.max(0, DRAFT_PORTRAIT_LIST.length - state.usedPortraits.length),
    exhausted: false,
  };
}

export function consumeNextDraftDocument(slot: DocumentSlotKey): {
  url: string;
  draftKey: string;
  fileName: string;
  remaining: number;
  exhausted: boolean;
} {
  const pool = DOCUMENT_SAMPLE_MAP[slot];
  const state = readDraftQueue();
  const used = new Set(state.usedDocs[slot]);
  const nextIdx = pool.findIndex((_, idx) => !used.has(idx));
  if (nextIdx === -1) {
    return { url: '', draftKey: '', fileName: '', remaining: 0, exhausted: true };
  }
  state.usedDocs[slot].push(nextIdx);
  writeDraftQueue(state);
  const padded = String(nextIdx + 1).padStart(2, '0');
  return {
    url: pool[nextIdx],
    draftKey: `doc-${slot}-${nextIdx + 1}`,
    fileName: `draft_doc_${slot}_${padded}.jpg`,
    remaining: Math.max(0, pool.length - state.usedDocs[slot].length),
    exhausted: false,
  };
}

export function consumeNextDraftApplicant(): {
  data: ApplicantFormData | null;
  draftKey: string;
  fileName: string;
  remaining: number;
  exhausted: boolean;
} {
  const state = readDraftQueue();
  const used = new Set(state.usedApplicants);
  const nextIdx = DRAFT_APPLICANT_POOL.findIndex((_, idx) => !used.has(idx));
  if (nextIdx === -1) {
    return { data: null, draftKey: '', fileName: '', remaining: 0, exhausted: true };
  }
  state.usedApplicants.push(nextIdx);
  writeDraftQueue(state);
  const padded = String(nextIdx + 1).padStart(2, '0');
  return {
    data: { ...DRAFT_APPLICANT_POOL[nextIdx] },
    draftKey: `person-${nextIdx + 1}`,
    fileName: `draft_person_${padded}.json`,
    remaining: Math.max(0, DRAFT_APPLICANT_POOL.length - state.usedApplicants.length),
    exhausted: false,
  };
}

export interface DraftDriveEntry {
  kind: 'portrait' | 'document' | 'person';
  fileName: string;
  sourceUrl?: string;
  personData?: ApplicantFormData;
}

export function getUnusedDraftDriveEntries(): DraftDriveEntry[] {
  const state = readDraftQueue();
  const usedPortraits = new Set(state.usedPortraits);
  const usedApplicants = new Set(state.usedApplicants);
  const out: DraftDriveEntry[] = [];

  DRAFT_PORTRAIT_LIST.forEach((url, idx) => {
    if (!usedPortraits.has(idx)) {
      out.push({
        kind: 'portrait',
        fileName: `draft_portrait_${String(idx + 1).padStart(2, '0')}.jpg`,
        sourceUrl: url,
      });
    }
  });

  (Object.keys(DOCUMENT_SAMPLE_MAP) as DocumentSlotKey[]).forEach((slot) => {
    const usedDocs = new Set(state.usedDocs[slot]);
    DOCUMENT_SAMPLE_MAP[slot].forEach((url, idx) => {
      if (!usedDocs.has(idx)) {
        out.push({
          kind: 'document',
          fileName: `draft_doc_${slot}_${String(idx + 1).padStart(2, '0')}.jpg`,
          sourceUrl: url,
        });
      }
    });
  });

  DRAFT_APPLICANT_POOL.forEach((person, idx) => {
    if (!usedApplicants.has(idx)) {
      out.push({
        kind: 'person',
        fileName: `draft_person_${String(idx + 1).padStart(2, '0')}.json`,
        personData: person,
      });
    }
  });

  return out;
}

export function getDraftQueueStats(): {
  portraitsRemaining: number;
  portraitsTotal: number;
  applicantsRemaining: number;
  applicantsTotal: number;
  docsRemaining: number;
  docsTotal: number;
} {
  const state = readDraftQueue();
  const docsTotal =
    DOCUMENT_SAMPLE_MAP.aadhar.length +
    DOCUMENT_SAMPLE_MAP.marksheet.length +
    DOCUMENT_SAMPLE_MAP.pan.length +
    DOCUMENT_SAMPLE_MAP.schoolCert.length;
  const docsUsed =
    state.usedDocs.aadhar.length +
    state.usedDocs.marksheet.length +
    state.usedDocs.pan.length +
    state.usedDocs.schoolCert.length;
  return {
    portraitsRemaining: Math.max(0, DRAFT_PORTRAIT_LIST.length - state.usedPortraits.length),
    portraitsTotal: DRAFT_PORTRAIT_LIST.length,
    applicantsRemaining: Math.max(0, DRAFT_APPLICANT_POOL.length - state.usedApplicants.length),
    applicantsTotal: DRAFT_APPLICANT_POOL.length,
    docsRemaining: Math.max(0, docsTotal - docsUsed),
    docsTotal,
  };
}

export function resetDraftQueue(): void {
  writeDraftQueue(emptyDraftQueue());
}
