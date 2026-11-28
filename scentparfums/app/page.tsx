import Experience from '@/components/Experience';
import { catalogJsonLd, jsonLdString } from '@/lib/jsonld';

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(catalogJsonLd()) }} />
      <Experience />
    </>
  );
}
