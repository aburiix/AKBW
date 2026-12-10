import { notFound } from 'next/navigation';
import ProfileSubPage, {
  type ProfileSection,
} from '@/features/profile/ui/ProfileSubPage';

const SECTIONS: ProfileSection[] = [
  'edit',
  'bts',
  'bank',
  'password',
  'xabarchi',
];

export default async function page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!SECTIONS.includes(section as ProfileSection)) notFound();
  return <ProfileSubPage section={section as ProfileSection} />;
}
