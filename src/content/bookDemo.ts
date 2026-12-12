/**
 * /book-a-demo. The meetings scheduler on a page of its own, with what the
 * call covers beside it (owner decision, 12 Dec 2026: a page, not a dialog).
 *
 * The agenda follows the sales team's standard meeting agenda. The 30
 * minutes is the slot length set on the CRM's scheduling page (checked
 * 12 Dec 2026); if that changes, change it here too.
 */

import type { PageMeta } from "./types";

export const bookDemoMeta: PageMeta = {
  title: "Book a demo",
  description:
    "Pick a 30-minute slot with the Algomotive team and see AI agents work through a finance process like yours.",
};

export const bookDemoPage = {
  heading: "Book a demo",
  lede: "Pick a 30-minute slot that suits you. The calendar shows the times our team has open, in your own time zone.",
  agenda: {
    heading: "What we cover",
    items: [
      {
        title: "Your process today",
        body: "Where the work sits now: the documents, the approvals and the systems your team uses.",
      },
      {
        title: "The agents at work",
        body: "A live walkthrough of one workflow from start to finish, including the step where your people approve.",
      },
      {
        title: "Your data, your control",
        body: "How the agents connect to the systems you already run, and how your business data stays private.",
      },
      {
        title: "What happens next",
        body: "If it fits, we pick one workflow and set up a discovery session around it.",
      },
    ],
  },
  attendees: {
    heading: "Who should join",
    body: "Someone from finance who knows the process. Bring operations or IT along if you have questions about your systems.",
  },
  /** `{sales}` becomes the sales address, as a link. */
  email: "Rather write? Email {sales} with a few times that suit you and we will send an invitation.",
  /** Read by screen readers as the label of the calendar panel. */
  calendarLabel: "Booking calendar",
} as const;
