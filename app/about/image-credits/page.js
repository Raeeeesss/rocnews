import Link from '@/components/ui/Link';
import { PageHeader } from '@/components/ui/Primitives';
import { CATEGORY_SECTIONS } from '@/lib/sections';
import { TOPIC_PHOTOS } from '@/lib/topic-photos';
import StoryImage from '@/components/news/StoryImage';

export const metadata = {
  title: 'Image credits',
  description: 'Where the pictures on RocNews come from, and the photographers and licences behind the section photos.',
  alternates: { canonical: '/about/image-credits' },
};

/** Where story pictures come from, and credits for the section photos (freely licensed, from Wikimedia Commons). */
export default function ImageCreditsPage() {
  return (
    <>
      <PageHeader
        kicker="About"
        title="Image credits"
        description="Every picture on a story is a picture of that news, from the company behind it or from a publisher that reported it, and is credited under the picture."
      />
      <div className="container-page py-6">
        <p className="max-w-3xl text-[14.5px] leading-relaxed text-muted">
          A story&rsquo;s picture comes with the news: the company&rsquo;s own announcement picture, or the picture of a report on it. It belongs to them and is
          credited to them on the story page. Each picture is used on one story only, and a story with no picture of its own is shown without one. The photos
          for the sections on the welcome page are freely licensed photos from Wikimedia Commons; thank you to the photographers below. To report a credit
          problem or ask for a picture to be removed,{' '}
          <Link href="/contact?kind=takedown" className="link">
            contact us
          </Link>
          .
        </p>
        <p className="mt-3 max-w-3xl text-[14.5px] leading-relaxed text-muted">
          The icons in Settings and the set-up are{' '}
          <a href="https://fonts.google.com/icons" className="link" rel="noopener" target="_blank">
            Material Symbols
          </a>{' '}
          by Google, used under the{' '}
          <a href="https://github.com/google/material-design-icons/blob/master/LICENSE" className="link" rel="noopener" target="_blank">
            Apache License 2.0
          </a>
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
