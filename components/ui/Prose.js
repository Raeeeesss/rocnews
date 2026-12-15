import Link from '@/components/ui/Link';
import OnThisPage from '@/components/ui/OnThisPage';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { INFO_LINKS } from '@/components/site/page-menus';

/** Right column of the About and policy pages. */
export function InfoAside() {
  return (
    <>
      <OnThisPage />
      <AsideBox title="Spotted a mistake?">
        <p>Corrections are reviewed by an editor and logged publicly.</p>
        <p className="flex flex-wrap gap-x-3">
          <Link href="/contact" className="link">Contact us</Link>
          <Link href="/corrections" className="link">Corrections log</Link>
        </p>
      </AsideBox>
    </>
  );
}

/** About and policy page body: menu of these pages, readable text, "On this page". */
export default function Prose({ children }) {
  return (
    <SideLayout nav={<SideNav title="About RocNews" links={INFO_LINKS} />} aside={<InfoAside />}>
      <div className="max-w-3xl text-[15.5px] leading-relaxed text-ink-2 [&>h2:first-child]:mt-0 [&_a]:font-semibold [&_a]:text-green [&_a:hover]:underline [&_h2]:mb-2 [&_h2]:mt-9 [&_h2]:text-[21px] [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:text-ink [&_h3]:mb-1 [&_h3]:mt-5 [&_h3]:text-[16px] [&_h3]:font-bold [&_h3]:text-ink [&_li]:mb-1.5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-4 [&_table]:mb-4 [&_table]:w-full [&_table]:text-[14px] [&_td]:border-b [&_td]:border-line [&_td]:py-2 [&_td]:pr-3 [&_th]:border-b-2 [&_th]:border-ink [&_th]:py-2 [&_th]:pr-3 [&_th]:text-left [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </SideLayout>
  );
}
