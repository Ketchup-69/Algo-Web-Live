import { Container, GradientField, Heading, Section, Text } from "@/components/ui";
import { MeetingsScheduler } from "@/components/sections/MeetingsScheduler";
import { bookDemoMeta, bookDemoPage } from "@/content/bookDemo";
import { site } from "@/content/site";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(bookDemoMeta);

/**
 * Book a demo: the calendar on the right, what the call covers on the left.
 * On a phone the calendar comes straight after the heading, so booking never
 * needs a scroll past the agenda. No closing band: the calendar is the
 * page's call to action.
 */
export default function BookDemoPage() {
  const [before, after] = bookDemoPage.email.split("{sales}");
  return (
    <main id="main" className="flex-1">
      <Section spacing="none" className="relative overflow-hidden pt-14 pb-(--space-section-md) sm:pt-20 lg:pt-24">
        <GradientField />
        <Container width="wide" className="relative">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:gap-x-20">
            <div>
              <Heading level={1} size="2xl" className="max-w-[16ch] text-balance">
                {bookDemoPage.heading}
              </Heading>
              <Text tone="muted" size="lg" className="mt-6 max-w-[44ch] text-pretty">
                {bookDemoPage.lede}
              </Text>
            </div>

            <MeetingsScheduler
              label={bookDemoPage.calendarLabel}
              className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
            />

            <div className="lg:col-start-1 lg:row-start-2">
              <h2 className="font-display text-xl font-semibold text-balance text-fg">{bookDemoPage.agenda.heading}</h2>
              <ul className="mt-4 flex flex-col">
                {bookDemoPage.agenda.items.map((item) => (
                  <li key={item.title} className="border-t border-border py-4">
                    <h3 className="text-base font-semibold text-fg">{item.title}</h3>
                    <p className="mt-1 text-sm text-fg-muted">{item.body}</p>
                  </li>
                ))}
              </ul>

              <h2 className="mt-8 font-display text-xl font-semibold text-balance text-fg">
                {bookDemoPage.attendees.heading}
              </h2>
              <Text tone="muted" className="mt-3 max-w-[48ch]">
                {bookDemoPage.attendees.body}
              </Text>

              <div className="mt-8 border-t border-border pt-6">
                <p className="max-w-[48ch] text-sm text-fg-muted">
                  {before}
                  <a href={`mailto:${site.email.sales}`} className="font-semibold text-fg underline underline-offset-4">
                    {site.email.sales}
                  </a>
                  {after}
                </p>
              </div>
            </div>
          </div>
        </Container>
      </Section>
    </main>
  );
}
