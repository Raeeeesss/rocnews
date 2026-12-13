import Link from 'next/link';
import { PageHeader } from '@/components/ui/Primitives';
import { CATEGORY_SECTIONS } from '@/lib/sections';
import { TOPIC_PHOTOS } from '@/lib/topic-photos';
import StoryImage from '@/components/news/StoryImage';

export const metadata = {
  title: 'Image credits',
  description: 'The photographers and licences behind the representative photos used on RocNews.',
  alternates: { canonical: '/about/image-credits' },
};

/** Credits for the representative topic photos (all freely licensed, from Wikimedia Commons). */
export default function ImageCreditsPage() {
  return (
    <>
      <PageHeader
        kicker="About"
        title="Image credits"
        description="When a story has no picture of its own, RocNews shows a representative photo for its topic. These are freely licensed photos from Wikimedia Commons. Thank you to the photographers below."
      />
      <div className="container-page py-6">
        <p className="max-w-3xl text-[14.5px] leading-relaxed text-muted">
          A representative photo is labelled as such under the picture on a story page. It illustrates the topic, not the event in the story. Pictures that come
          from a publisher are credited to that publisher on the story page and belong to them. To report a credit problem or ask for a picture to be removed,{' '}
          <Link href="/contact?kind=takedown" className="link">
            contact us
          </Link>
          .
        </p>
        {Object.entries(TOPIC_PHOTOS).map(([key, photos]) => (
          <section key={key} className="mt-10">
            <h2 className="section-rule mb-4 text-[15px] font-extrabold uppercase tracking-[0.05em]">{CATEGORY_SECTIONS[key]?.title || key}</h2>
            <ul className="grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
              {photos.map((p) => (
                <li key={p.src}>
                  <StoryImage src={p.src} ratio="3 / 2" />
                  <div className="mt-2 text-[13px] leading-snug">
                    <a href={p.source} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-ink hover:underline">
                      {p.author}
                    </a>
                    <div className="text-muted">
                      Wikimedia Commons ·{' '}
                      {p.licenseUrl ? (
                        <a href={p.licenseUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                          {p.license}
                        </a>
                      ) : (
                        p.license
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="mt-12">
          <h2 className="section-rule mb-4 text-[15px] font-extrabold uppercase tracking-[0.05em]">Seasonal decorations</h2>
          <p className="max-w-3xl text-[14.5px] leading-relaxed text-muted">
            Some seasonal pictures (Santa, the tree, the snowman, the penguin, the skier, the reindeer, gifts, party poppers and balloons) are from{' '}
            <a href="https://github.com/microsoft/fluentui-emoji" target="_blank" rel="noopener noreferrer nofollow" className="link">
              Fluent Emoji
            </a>{' '}
            by Microsoft, used under the{' '}
            <a href="https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE" target="_blank" rel="noopener noreferrer nofollow" className="link">
              MIT licence
            </a>
            . The pookalam, kanikkonna, lanterns, kasavu borders, mailanchi-style corners, tricolour lines, lights, diyas, rain drops, snow and the other drawings were made for RocNews.
          </p>
        </section>
      </div>
    </>
  );
}
