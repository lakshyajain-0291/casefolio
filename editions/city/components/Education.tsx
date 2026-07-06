import type { FC } from 'react';
import { useContent } from '../../../shared/content/ContentProvider';
import { SECTION_NUMBERS } from '../../../shared/config/env';
import { formatDateRange } from '../../../shared/format';
import SectionHeading from './t1/SectionHeading';
import { align } from './t1/layout';

const Education: FC = () => {
  const { content, isLoading } = useContent();
  const items = content?.education ?? [];
  const a = align(SECTION_NUMBERS.EDUCATION);

  return (
    <section
      id="education"
      className="relative py-28"
      data-section-number={SECTION_NUMBERS.EDUCATION !== 0 ? SECTION_NUMBERS.EDUCATION : 0}
    >
      <div className="container relative z-[1] mx-auto px-4">
        <div className={`w-full md:w-4/5 ${a.block}`}>
          <SectionHeading n={SECTION_NUMBERS.EDUCATION} title="Education" />

          {items.length === 0 ? (
            <p className="text-darktech-muted">{isLoading ? 'Loading…' : 'Education information not available.'}</p>
          ) : (
            <ul className="border-t border-darktech-border text-left">
              {items.map((edu, index) => (
                <li
                  key={`${edu.institution}-${index}`}
                  className="group grid gap-x-8 gap-y-2 border-b border-darktech-border py-7 transition-colors hover:bg-darktech-card/40 md:grid-cols-[10rem_1fr_auto] md:px-4"
                >
                  <p className="t1-num pt-1.5 text-sm text-darktech-text/80">{formatDateRange(edu.period)}</p>
                  <div>
                    <h3 className="text-2xl leading-tight transition-colors group-hover:text-darktech-neon-green">{edu.degree}</h3>
                    <p className="mt-1 text-darktech-muted">{edu.institution}</p>
                  </div>
                  {edu.grade && (
                    <p className="t1-num self-start text-sm text-darktech-text md:pt-1.5">
                      <span className="mr-2 font-inter text-darktech-muted">Grade</span>
                      {edu.grade}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

export default Education;
