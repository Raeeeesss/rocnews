import { redirect } from 'next/navigation';

/** Companies are entities of kind "company"; the shared directory lives at /topics. */
export default function CompaniesPage() {
  redirect('/topics?kind=company');
}
