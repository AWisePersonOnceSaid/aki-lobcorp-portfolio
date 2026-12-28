import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { AnonymousDoodlePad } from './AnonymousDoodlePad'

/**
 * EXTRACTION TEAM (Binah — Atziluth Layer)
 * Dedicated spacious full-width section for the private StrawPage-style
 * 800×500 Anonymous Doodle Area.
 */
export function ExtractionTeamSection() {
  return (
    <section
      id="dept-extraction"
      data-department="extraction"
      aria-labelledby="extraction-team-heading"
      className="scroll-mt-32"
    >
      <DepartmentHeader
        code="ATZILUTH-DEPTHS // EXTRACTION"
        teamName="EXTRACTION TEAM"
        sephirahName="BINAH"
        subtitle="Draw something here and send it to me anonymously! — Private 800×500 Doodle Canvas"
        portraitSrc={LOBCORP_ASSETS.portraits.binah}
        accentColor="#D4AF37"
        hazardClass="hazard-binah"
        rightBadge="PRIVATE TO AKI"
      />

      <h2 id="extraction-team-heading" className="sr-only">
        Extraction Team — Private Anonymous Doodle Area
      </h2>

      <AnonymousDoodlePad />
    </section>
  )
}
