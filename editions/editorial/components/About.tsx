import { useContent } from '../../../shared/content/ContentProvider';
import Section from './Section';

/**
 * No entrance motion: the text mounts when the JSON arrives, and a variant
 * child of an already-fired parent would stay invisible. The block reserves
 * its height so the arrival does not shift the page.
 */
const About = () => {
  const { content } = useContent();
  return (
    <Section id="about" label="About">
      <div className="t2-prose min-h-[9lh]">
        <p className="text-foreground/90">{content?.profile.about}</p>
      </div>
    </Section>
  );
};

export default About;
