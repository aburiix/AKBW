import { Redirect, useLocalSearchParams } from 'expo-router';

/** Eski «Yordam chati» va «Mahsulot so'rash» — endi bitta umumiy chat (AI + operator), «Chat» bo'limida. */
export default function ChatScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return <Redirect href={kind === 'help' ? { pathname: '/ai', params: { operator: '1' } } : '/ai'} />;
}
