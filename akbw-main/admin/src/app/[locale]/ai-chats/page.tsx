import { redirect } from 'next/navigation';

// Bu bölim endi «Chatlar» içida (umumiy chat: AI + operator)
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/chats`);
}
