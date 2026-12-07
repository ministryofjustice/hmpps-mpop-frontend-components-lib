import nunjucks from 'nunjucks'
import { JSDOM } from 'jsdom'
import showEarlyEngagementStage from './earlyEngagementStageTestHelper'
import { mpopNunjucksSetup } from '../../../utils/nunjucksFilters'

const env = nunjucks.configure(['src/components', 'node_modules/govuk-frontend/dist'], { autoescape: true })
mpopNunjucksSetup(env)

const renderPartial = (params: Record<string, unknown> & { currentPhase?: { phase?: { code?: string } } } = {}) => {
  const phaseCode = params.currentPhase?.phase?.code?.toUpperCase()
  const html = env.render('supervision-package/partials/_view-appointments.njk', {
    params,
    phaseCode,
    showEarlyEngagementStage: showEarlyEngagementStage(params),
  })
  return new JSDOM(html).window.document
}

describe('_view-appointments partial', () => {
  it('does not render a link when allAppointmentsHref is missing', () => {
    const document = renderPartial({})

    expect(document.querySelector('a.govuk-link')).toBeNull()
  })

  describe('when the current phase is not final third', () => {
    it('renders a "View all appointments" link with the provided href', () => {
      const document = renderPartial({ allAppointmentsHref: '/appointments' })

      const link = document.querySelector('a.govuk-link')

      expect(link?.textContent?.trim()).toBe('View all appointments')
      expect(link?.getAttribute('href')).toBe('/appointments')
      expect(link?.getAttribute('data-ai-id')).toBe('supervisionPackageViewAllAppointmentsLink')
    })

    it('renders the "View all appointments" link for other phase codes', () => {
      const document = renderPartial({
        allAppointmentsHref: '/appointments',
        currentPhase: { phase: { code: 'STANDARD' } },
      })

      const link = document.querySelector('a.govuk-link')

      expect(link?.textContent?.trim()).toBe('View all appointments')
    })
  })

  describe('when the current phase is final third', () => {
    const renderFinalThird = (flags: Record<string, boolean> | undefined, completed: number, weeks: number) =>
      renderPartial({
        allAppointmentsHref: '/appointments',
        currentPhase: { phase: { code: 'FTHRD' } },
        earlyEngagement: { completed, weeks },
        ...(flags && { flags }),
      })

    describe('when newEarlyEngagementIdentification is off', () => {
      it.each`
        flags                                          | completed | weeks
        ${undefined}                                   | ${2}      | ${3}
        ${{ newEarlyEngagementIdentification: false }} | ${2}      | ${3}
        ${{ newEarlyEngagementIdentification: false }} | ${3}      | ${3}
        ${{ newEarlyEngagementIdentification: false }} | ${4}      | ${3}
      `(
        'renders a "View last appointment" link regardless of weeks (flags: $flags, completed: $completed, weeks: $weeks)',
        ({ flags, completed, weeks }) => {
          const link = renderFinalThird(flags, completed, weeks).querySelector('a.govuk-link')

          expect(link?.textContent?.trim()).toBe('View last appointment')
          expect(link?.getAttribute('href')).toBe('/appointments')
          expect(link?.getAttribute('data-ai-id')).toBe('supervisionPackageViewLastAppointmentLink')
        },
      )
    })

    describe('when newEarlyEngagementIdentification is on', () => {
      const flags = { newEarlyEngagementIdentification: true }

      it.each`
        completed | weeks
        ${3}      | ${3}
        ${4}      | ${3}
      `(
        'renders a "View last appointment" link when completed ($completed) >= weeks ($weeks)',
        ({ completed, weeks }) => {
          const link = renderFinalThird(flags, completed, weeks).querySelector('a.govuk-link')

          expect(link?.textContent?.trim()).toBe('View last appointment')
          expect(link?.getAttribute('data-ai-id')).toBe('supervisionPackageViewLastAppointmentLink')
        },
      )

      it('renders a "View all appointments" link when completed < weeks', () => {
        const link = renderFinalThird(flags, 2, 3).querySelector('a.govuk-link')

        expect(link?.textContent?.trim()).toBe('View all appointments')
        expect(link?.getAttribute('data-ai-id')).toBe('supervisionPackageViewAllAppointmentsLink')
      })
    })
  })

  describe('when the current phase is not final third and newEarlyEngagementIdentification is on', () => {
    it('renders a "View all appointments" link even when completed >= weeks', () => {
      const document = renderPartial({
        allAppointmentsHref: '/appointments',
        currentPhase: { phase: { code: 'STD' } },
        earlyEngagement: { completed: 4, weeks: 3 },
        flags: { newEarlyEngagementIdentification: true },
      })

      expect(document.querySelector('a.govuk-link')?.textContent?.trim()).toBe('View all appointments')
    })
  })
})
