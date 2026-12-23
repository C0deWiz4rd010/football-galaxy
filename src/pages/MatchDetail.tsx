import { PageWrapper } from '@/components/layout/PageWrapper'
import { NotFoundState } from '@/components/shared/StatusStates'

/**
 * Placeholder: the match centre is not built yet and nothing links here. The
 * data layer (`useMatchCenter`) is ready, see docs/handoff/.
 */
export default function MatchDetail() {
  return (
    <PageWrapper>
      <NotFoundState />
    </PageWrapper>
  )
}
