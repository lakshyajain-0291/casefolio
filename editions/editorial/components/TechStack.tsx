import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useContent } from '../../../shared/content/ContentProvider';
import Section, { SectionPending } from './Section';
import { ink, leading, onScroll } from '../motion';

const TechStack = () => {
  const { content, isLoading } = useContent();
  const tools = content?.tools ?? [];

  // Highlights grouped by area, in the order the areas first appear.
  const categories = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof content>['highlights']>();
    (content?.highlights ?? []).forEach((s) => groups.set(s.area, [...(groups.get(s.area) ?? []), s]));
    return [...groups.entries()];
  }, [content]);

  return (
    <Section id="tech-stack" label="Stack">
      {isLoading ? (
        <SectionPending />
      ) : categories.length === 0 && tools.length === 0 ? (
        <p className="text-muted-foreground">No skills data yet.</p>
      ) : (
        <motion.div variants={leading(0.08)} {...onScroll}>
          <motion.p variants={ink} className="text-muted-foreground">
            Grouped by area, each with the work it was used in.
          </motion.p>

          <dl className="mt-10 space-y-8">
            {categories.map(([category, skills]) => (
              <motion.div key={category} variants={ink} className="grid gap-3 sm:grid-cols-8 sm:gap-4">
                <dt className="t2-meta mt-0.5 uppercase sm:col-span-2">{category}</dt>
                <dd className="space-y-3 sm:col-span-6">
                  {skills.map((skill) => (
                    <div key={skill.name} className="group" title={skill.evidence}>
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="text-foreground">{skill.name}</span>
                      </div>
                      {skill.evidence && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{skill.evidence}</p>}
                    </div>
                  ))}
                </dd>
              </motion.div>
            ))}
          </dl>

          {tools.length > 0 && (
            <motion.p variants={ink} className="mt-12 border-t border-border pt-6 leading-relaxed text-muted-foreground">
              Also:{' '}
              {tools.map((t, i) => (
                <span key={`${t.name}-${i}`}>
                  <span className="text-foreground">{t.name}</span>
                  {i < tools.length - 1 ? <span className="text-primary/70">{' · '}</span> : '.'}
                </span>
              ))}
            </motion.p>
          )}
        </motion.div>
      )}
    </Section>
  );
};

export default TechStack;
