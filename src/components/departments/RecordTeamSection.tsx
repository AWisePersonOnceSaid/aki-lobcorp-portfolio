import { LOBCORP_ASSETS } from '../../data/portfolioData'
import { DepartmentHeader } from '../DepartmentHeader'
import { DepartmentRoomBackdrop } from '../DepartmentRoomBackdrop'
import { DontTouchMeButton } from '../DontTouchMeButton'
import { FeedbackBulletinPanel } from './FeedbackBulletinPanel'

/**
 * RECORD TEAM (Hokma — Atziluth Layer)
 * Dedicated full-width section for the Toyhouse-style public Anonymous Feedback Bulletin.
 */
export function RecordTeamSection() {
  return (
    <section
      id="dept-record"
      data-department="record"
      aria-labelledby="record-team-heading"
      className="dept-room-frame relative isolate scroll-mt-32 overflow-hidden border border-[#CBD5E1]/22 p-3 sm:p-4"
    >
      <DepartmentRoomBackdrop department="record" accent="#CBD5E1" />
      <DepartmentHeader
        code="ATZILUTH-UPPER // RECORD"
        teamName="RECORD TEAM"
        sephirahName="HOKMA"
        subtitle="Comment your feedback here. — Public Anonymous Feedback Bulletin & Replies"
        portraitSrc={LOBCORP_ASSETS.portraits.hokma}
        accentColor="#CBD5E1"
        hazardClass="hazard-silver"
        rightBadge="PUBLIC BULLETIN"
      />

      <h2 id="record-team-heading" className="sr-only">
        Record Team — Anonymous Feedback Bulletin
      </h2>

      <FeedbackBulletinPanel />

      <DontTouchMeButton department="record" />
    </section>
  )
}
