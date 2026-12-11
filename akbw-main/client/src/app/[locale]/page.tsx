import Welcome from '@/widgets/welcome';
import type { Metadata } from 'next';
import { pageMetadata, siteJsonLd } from '@/shared/config/seo';

export const revalidate = 3600;

interface HomePageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: HomePageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'home', '/');
}

export default async function Home({ params }: HomePageProps) {
  const { locale } = await params;
  return (
    <div>
      <script
        id="site-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(siteJsonLd(locale)).replace(/</g, '\\u003c'),
        }}
      />
      <Welcome />
    </div>
  );
}
