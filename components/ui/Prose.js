/** Long-form page wrapper with consistent typography. */
export default function Prose({ children }) {
  return (
    <div className="container-page *:max-w-3xl py-8 text-[15.5px] leading-relaxed text-ink-2 [&_a]:font-semibold [&_a]:text-green [&_a:hover]:underline [&_h2]:mb-2 [&_h2]:mt-9 [&_h2]:text-[21px] [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:text-ink [&_h3]:mb-1 [&_h3]:mt-5 [&_h3]:text-[16px] [&_h3]:font-bold [&_h3]:text-ink [&_li]:mb-1.5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-4 [&_table]:mb-4 [&_table]:w-full [&_table]:text-[14px] [&_td]:border-b [&_td]:border-line [&_td]:py-2 [&_td]:pr-3 [&_th]:border-b-2 [&_th]:border-ink [&_th]:py-2 [&_th]:pr-3 [&_th]:text-left [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6">
      {children}
    </div>
  );
}
