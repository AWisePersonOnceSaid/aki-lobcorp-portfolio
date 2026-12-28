import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { AnonymousDoodlePad } from './AnonymousDoodlePad'

/**
 * DISCIPLINARY TEAM (Gebura — Lower Briah Right Branch, Crimson Red `#E63946`)
 * Houses the private StrawPage-style 560×380 Anonymous Doodle Area,
 * paired symmetrically beside Welfare Team (Chesed) in Lower Briah.
 */
export function DisciplinaryTeamSection() {
  return (
    <section
      id="dept-disciplinary"
      data-department="disciplinary"
      aria-labelledby="disciplinary-team-heading"
      className="flex h-full scroll-mt-32 flex-col"
    >
      <DepartmentHeader
        code="BRIAH-EAST // RIGHT BRANCH"
        teamName="DISCIPLINARY TEAM"
        sephirahName="GEBURA"
        subtitle="Draw something here and send it to me anonymously! — Private Doodle Drop"
        portraitSrc={LOBCORP_ASSETS.portraits.gebura}
        accentColor="#E63946"
        hazardClass="hazard-red"
        rightBadge="PRIVATE TO AKI"
      />

      <h2 id="disciplinary-team-heading" className="sr-only">
        Disciplinary Team — Private Anonymous Doodle Area
      </h2>

      <AnonymousDoodlePad />
    </section>
  )
}
