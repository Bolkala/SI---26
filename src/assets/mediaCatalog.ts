import emp01Photo from './images/emp_01_aarav_1797780142319.jpg';
import emp02Photo from './images/emp_02_ananya_1797780141632.jpg';
import emp03Photo from './images/emp_03_rohan_1797780142067.jpg';
import emp04Photo from './images/emp_04_priya_1797780143045.jpg';
import emp05Photo from './images/emp_05_vikram_1797780141911.jpg';
import emp06Photo from './images/emp_06_meera_1797780161620.jpg';
import emp07Photo from './images/emp_07_arjun_1797780160051.jpg';
import emp08Photo from './images/emp_08_kavya_1797780162168.jpg';
import emp09Photo from './images/emp_09_siddharth_1797780162545.jpg';
import emp10Photo from './images/emp_10_divya_1797780162973.jpg';
import emp11Photo from './images/emp_11_aditya_1797780181651.jpg';
import emp12Photo from './images/emp_12_sneha_1797780183579.jpg';
import emp13Photo from './images/emp_13_karthik_1797780183327.jpg';
import emp14Photo from './images/emp_14_ishita_1797780183268.jpg';
import emp15Photo from './images/emp_15_nikhil_1797780183152.jpg';
import workDocsArchive from './images/work_docs_archive_1797780347929.jpg';
import workFieldSurvey from './images/work_field_survey_1797780344883.jpg';
import workReviewStudio from './images/work_review_studio_1797780346116.jpg';

export const EMPLOYEE_PORTRAIT_CATALOG = {
  male_1: emp01Photo,
  female_1: emp02Photo,
  male_2: emp03Photo,
  female_2: emp04Photo,
  male_3: emp05Photo,
  female_3: emp06Photo,
  male_4: emp07Photo,
  female_4: emp08Photo,
  male_5: emp09Photo,
  female_5: emp10Photo,
  male_6: emp11Photo,
  female_6: emp12Photo,
  male_7: emp13Photo,
  female_7: emp14Photo,
  male_8: emp15Photo,
} as const;

export type EmployeePortraitKey = keyof typeof EMPLOYEE_PORTRAIT_CATALOG;

export const WORK_COVER_CATALOG = {
  field_survey: workFieldSurvey,
  docs_archive: workDocsArchive,
  review_studio: workReviewStudio,
} as const;

export type WorkCoverKey = keyof typeof WORK_COVER_CATALOG;

export const WORK_COVER_OPTIONS: { key: WorkCoverKey; label: string; src: string }[] = [
  { key: 'field_survey', label: 'Field Survey', src: workFieldSurvey },
  { key: 'docs_archive', label: 'Documents & Archive', src: workDocsArchive },
  { key: 'review_studio', label: 'Review & Coordination', src: workReviewStudio },
];

export function resolveEmployeePortrait(key: string | undefined): string {
  if (key && key in EMPLOYEE_PORTRAIT_CATALOG) {
    return EMPLOYEE_PORTRAIT_CATALOG[key as EmployeePortraitKey];
  }
  const values = Object.values(EMPLOYEE_PORTRAIT_CATALOG);
  return values[Math.floor(Math.random() * values.length)];
}

export function resolveWorkCover(key: string | undefined, roleHint?: string): string {
  if (key && key in WORK_COVER_CATALOG) {
    return WORK_COVER_CATALOG[key as WorkCoverKey];
  }
  const hint = (roleHint ?? '').toLowerCase();
  if (hint.includes('doc') || hint.includes('form')) return workDocsArchive;
  if (hint.includes('review') || hint.includes('inst')) return workReviewStudio;
  return workFieldSurvey;
}
