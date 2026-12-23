import type { PageId } from '../types';
import { ProjectsPage } from './ProjectsPage';

export function HrPage({ onNavigate }: { onNavigate?: (page: PageId) => void }) {
  return <ProjectsPage onNavigate={onNavigate} />;
}
