import { TERMS_SECTIONS, TERMS_SUMMARY } from '@lendshelf/core/features/terms/terms';

/** The short summary, in a highlighted box above the full terms. */
export function TermsSummary() {
  return (
    <section
      aria-labelledby="terms-summary"
      className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4"
    >
      <h2 id="terms-summary" className="text-base font-semibold">
        In short
      </h2>
      <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-6">
        {TERMS_SUMMARY.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}

/** Every section of the terms of use, each with a heading. */
export function TermsSections() {
  return (
    <div className="flex flex-col gap-5">
      {TERMS_SECTIONS.map((section) => (
        <section key={section.heading} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">{section.heading}</h2>
          {section.paragraphs.map((p) => (
            <p key={p} className="text-sm leading-6 text-muted-foreground">
              {p}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
