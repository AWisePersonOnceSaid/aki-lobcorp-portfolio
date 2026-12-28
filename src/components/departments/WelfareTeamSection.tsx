import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { AnonymousDoodlePad } from './AnonymousDoodlePad'
import { FeedbackBulletinPanel } from './FeedbackBulletinPanel'

/**
 * WELFARE TEAM (Feedback Bulletin & Anonymous Doodle Drop)
 * Directed by Chesed — pairs a public Toyhouse-style anonymous Feedback Bulletin
 * with a private StrawPage-style Anonymous Doodle Drop canvas.
 */
export function WelfareTeamSection() {
  return (
    <section
      id="dept-welfare"
      data-department="welfare"
      aria-labelledby="welfare-team-heading"
      className="scroll-mt-32"
    >
      <DepartmentHeader
        code="DEPT-05 // BRIAH-WELFARE"
        teamName="WELFARE TEAM"
        sephirahName="CHESED"
        subtitle="Feedback Bulletin & Anonymous Doodle Drop"
        portraitSrc={LOBCORP_ASSETS.portraits.chesed}
        accentColor="#38A8F5"
        hazardClass="hazard-blue"
        rightBadge="OPEN TO VISITORS"
      />

      <h2 id="welfare-team-heading" className="sr-only">
        Welfare Team — Feedback Bulletin and Anonymous Doodle Drop
      </h2>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FeedbackBulletinPanel />
        </div>
        <div className="lg:col-span-5">
          <AnonymousDoodlePad />
        </div>
      </div>
    </section>
  )
}
