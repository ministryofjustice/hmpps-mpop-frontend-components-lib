import nunjucks from 'nunjucks'
import { JSDOM } from 'jsdom'
import showEarlyEngagementStage from './earlyEngagementStageTestHelper'
import { mpopNunjucksSetup } from '../../../utils/nunjucksFilters'
import { getPrimarySentence } from '../../../utils/getPrimarySentence'
import { FrontendSentence } from '../../../types/SupervisionPackage'

const env = nunjucks.configure(['src/components', 'node_modules/govuk-frontend/dist'], { autoescape: true })
mpopNunjucksSetup(env)

const renderPartial = (params: Record<string, unknown> & { currentPhase?: { phase?: { code?: string } } } = {}) => {
  const phaseCode = params.currentPhase?.phase?.code?.toUpperCase()
  // mirrors `{% set sentence = params.context.sentences | getPrimarySentence %}` in template.njk
  const sentence = getPrimarySentence((params as { context?: { sentences?: FrontendSentence[] } }).context?.sentences)
  const html = env.render('supervision-package/partials/_action-buttons.njk', {
    params,
    phaseCode,
    sentence,
    showEarlyEngagementStage: showEarlyEngagementStage(params),
  })
  return new JSDOM(html).window.document
}

const inCustodySentences = [{ isPrimarySentence: true, custody: { status: { code: 'C', description: 'In custody' } } }]
const atLargeSentences = [{ isPrimarySentence: true, custody: { location: { code: 'UATLRG' } } }]

describe('_action-buttons partial', () => {
  describe('button group visibility', () => {
    it('renders the button group when not in custody, not at large, not final third and an action is available', () => {
      const document = renderPartial({ arrangeAppointmentHref: '/arrange' })

      expect(document.querySelector('.govuk-button-group')).not.toBeNull()
    })

    it('does not render the button group when no action is available', () => {
      const document = renderPartial({})

      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    it('does not render the button group when the person is in custody', () => {
      const document = renderPartial({
        arrangeAppointmentHref: '/arrange',
        context: { sentences: inCustodySentences },
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    it('does not render the button group when the person is at large', () => {
      const document = renderPartial({
        arrangeAppointmentHref: '/arrange',
        context: { sentences: atLargeSentences },
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    describe('when the phase is final third and newEarlyEngagementIdentification is off', () => {
      it.each`
        flags                                          | completed | weeks
        ${undefined}                                   | ${2}      | ${3}
        ${{ newEarlyEngagementIdentification: false }} | ${2}      | ${3}
        ${{ newEarlyEngagementIdentification: false }} | ${3}      | ${3}
        ${{ newEarlyEngagementIdentification: false }} | ${4}      | ${3}
      `(
        'does not render the button group regardless of weeks (flags: $flags, completed: $completed, weeks: $weeks)',
        ({ flags, completed, weeks }) => {
          const document = renderPartial({
            arrangeAppointmentHref: '/arrange',
            currentPhase: { phase: { code: 'FTHRD' } },
            earlyEngagement: { completed, weeks },
            ...(flags && { flags }),
          })

          expect(document.querySelector('.govuk-button-group')).toBeNull()
        },
      )
    })

    describe('when the phase is final third and newEarlyEngagementIdentification is on', () => {
      const flags = { newEarlyEngagementIdentification: true }

      it.each`
        completed | weeks
        ${3}      | ${3}
        ${4}      | ${3}
      `('does not render the button group when completed ($completed) >= weeks ($weeks)', ({ completed, weeks }) => {
        const document = renderPartial({
          arrangeAppointmentHref: '/arrange',
          currentPhase: { phase: { code: 'FTHRD' } },
          earlyEngagement: { completed, weeks },
          flags,
        })

        expect(document.querySelector('.govuk-button-group')).toBeNull()
      })

      it('renders the button group when completed < weeks', () => {
        const document = renderPartial({
          arrangeAppointmentHref: '/arrange',
          currentPhase: { phase: { code: 'FTHRD' } },
          earlyEngagement: { completed: 2, weeks: 3 },
          flags,
        })

        expect(document.querySelector('.govuk-button-group')).not.toBeNull()
      })
    })

    it.each`
      flags                                         | completed | weeks
      ${undefined}                                  | ${1}      | ${3}
      ${{ newEarlyEngagementIdentification: true }} | ${4}      | ${3}
    `(
      'renders the button group when the phase is not final third (flags: $flags, completed: $completed, weeks: $weeks)',
      ({ flags, completed, weeks }) => {
        const document = renderPartial({
          arrangeAppointmentHref: '/arrange',
          currentPhase: { phase: { code: 'STD' } },
          earlyEngagement: { completed, weeks },
          ...(flags && { flags }),
        })

        expect(document.querySelector('.govuk-button-group')).not.toBeNull()
      },
    )
  })

  describe('arrange an appointment button', () => {
    it('renders the arrange an appointment button with the provided href', () => {
      const document = renderPartial({ arrangeAppointmentHref: '/arrange-appointment' })

      const button = Array.from(document.querySelectorAll('a.govuk-button')).find(a =>
        a.textContent?.includes('Arrange an appointment'),
      )

      expect(button?.getAttribute('href')).toBe('/arrange-appointment')
      expect(button?.getAttribute('data-ai-id')).toBe('supervisionPackageArrangeAppointmentLink')
    })

    it('does not render the arrange an appointment button when arrangeAppointmentHref is missing', () => {
      const document = renderPartial({ crn: 'X123456', deliusBaseURL: 'https://delius.example.com' })

      const button = Array.from(document.querySelectorAll('a.govuk-button')).find(a =>
        a.textContent?.includes('Arrange an appointment'),
      )

      expect(button).toBeUndefined()
    })
  })

  describe('Update risk flags on NDelius button', () => {
    it('renders the Update risk flags on NDelius button with a deeplink built from crn and deliusBaseURL', () => {
      const document = renderPartial({ crn: 'X123456', deliusBaseURL: 'https://delius.example.com' })

      const button = Array.from(document.querySelectorAll('a.govuk-button')).find(a =>
        a.textContent?.includes('Update risk flags on NDelius'),
      )

      expect(button?.getAttribute('href')).toBe(
        'https://delius.example.com/NDelius-war/delius/JSP/deeplink.xhtml?component=RegisterSummary&CRN=X123456',
      )
      expect(button?.classList.contains('govuk-button--secondary')).toBe(true)
      expect(button?.getAttribute('data-ai-id')).toBe('supervisionPackageUpdateRiskFlagsLink')
    })

    it('does not render the Update risk flags on NDelius button when crn is missing', () => {
      const document = renderPartial({
        arrangeAppointmentHref: '/arrange',
        deliusBaseURL: 'https://delius.example.com',
      })

      const button = Array.from(document.querySelectorAll('a.govuk-button')).find(a =>
        a.textContent?.includes('Update risk flags on NDelius'),
      )

      expect(button).toBeUndefined()
    })

    it('does not render the Update risk flags on NDelius button when deliusBaseURL is missing', () => {
      const document = renderPartial({ arrangeAppointmentHref: '/arrange', crn: 'X123456' })

      const button = Array.from(document.querySelectorAll('a.govuk-button')).find(a =>
        a.textContent?.includes('Update risk flags on NDelius'),
      )

      expect(button).toBeUndefined()
    })
  })

  it('renders both buttons when all details are provided', () => {
    const document = renderPartial({
      arrangeAppointmentHref: '/arrange',
      crn: 'X123456',
      deliusBaseURL: 'https://delius.example.com',
    })

    const buttons = Array.from(document.querySelectorAll('a.govuk-button'))

    expect(buttons).toHaveLength(2)
  })
})
