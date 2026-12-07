import nunjucks from 'nunjucks'
import { JSDOM } from 'jsdom'
import showEarlyEngagementStage from './earlyEngagementStageTestHelper'

const env = nunjucks.configure(['src/components', 'node_modules/govuk-frontend/dist'], { autoescape: true })

const renderPartial = (params: Record<string, unknown> & { currentPhase?: { phase?: { code?: string } } } = {}) => {
  const phaseCode = params.currentPhase?.phase?.code?.toUpperCase()
  const html = env.render('supervision-package/partials/_progress-bar.njk', {
    params,
    phaseCode,
    showEarlyEngagementStage: showEarlyEngagementStage(params),
  })
  return new JSDOM(html).window.document
}

describe('_progress-bar partial', () => {
  describe('progress bar width percentage', () => {
    it.each`
      appointmentsEarlyEngagementCompleted | earlyEngagementWeeks | expectedPercent
      ${2}                                 | ${4}                 | ${50}
      ${3}                                 | ${4}                 | ${75}
      ${4}                                 | ${4}                 | ${100}
      ${1}                                 | ${3}                 | ${33}
      ${0}                                 | ${5}                 | ${0}
    `(
      'sets width to $expectedPercent% when $appointmentsEarlyEngagementCompleted of $earlyEngagementWeeks appointments completed (Early engagement)',
      ({ appointmentsEarlyEngagementCompleted, earlyEngagementWeeks, expectedPercent }) => {
        const document = renderPartial({
          currentPhase: { phase: { code: 'INIT' } },
          earlyEngagement: { completed: appointmentsEarlyEngagementCompleted, weeks: earlyEngagementWeeks },
          currentYear: { appointments: { scheduled: 0, completed: appointmentsEarlyEngagementCompleted } },
        })

        const bar = document.querySelector(
          '.appointment-progress__bar, .appointment-progress__bar-maximum',
        ) as HTMLElement
        expect(bar).not.toBeNull()
        expect(bar.classList.contains(`appointment-progress__bar--width-${expectedPercent}`)).toBe(true)
      },
    )

    it('uses the bar-maximum class when progress reaches 100%', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        currentYear: { appointments: { allowance: 5, completed: 5, scheduled: 0 } },
        earlyEngagement: { completed: 0 },
      })

      expect(document.querySelector('.appointment-progress__bar-maximum')).not.toBeNull()
      expect(document.querySelector('.appointment-progress__bar')).toBeNull()
    })

    it('uses the standard bar class when progress is below 100%', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 3, weeks: 5 },
        currentYear: { appointments: { scheduled: 0 } },
      })

      expect(document.querySelector('.appointment-progress__bar')).not.toBeNull()
      expect(document.querySelector('.appointment-progress__bar-maximum')).toBeNull()
    })
  })

  describe('Early engagement phase', () => {
    it.each`
      appointmentsEarlyEngagementCompleted | earlyEngagementWeeks | expectedRemaining
      ${0}                                 | ${5}                 | ${5}
      ${2}                                 | ${5}                 | ${3}
      ${5}                                 | ${5}                 | ${0}
      ${1}                                 | ${4}                 | ${3}
    `(
      'shows $expectedRemaining remaining when $appointmentsEarlyEngagementCompleted of $earlyEngagementWeeks completed',
      ({ appointmentsEarlyEngagementCompleted, earlyEngagementWeeks, expectedRemaining }) => {
        const document = renderPartial({
          currentPhase: { phase: { code: 'INIT' } },
          earlyEngagement: { completed: appointmentsEarlyEngagementCompleted, weeks: earlyEngagementWeeks },
          currentYear: { appointments: { scheduled: 0, completed: appointmentsEarlyEngagementCompleted } },
        })

        const paragraphs = Array.from(document.querySelectorAll('p.govuk-body-l'))
        const remainingText = paragraphs[1]?.textContent?.trim()
        expect(remainingText).toBe(String(expectedRemaining))
      },
    )

    it('shows earlyEngagementWeeks as the Maximum allowance', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 2, weeks: 8 },
        currentYear: { appointments: { scheduled: 0 } },
      })

      const paragraphs = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(paragraphs[0]?.textContent?.trim()).toBe('8')
    })
  })

  describe('non-Early engagement phase', () => {
    it.each`
      appointmentsAllowance | earlyEngagementWeeks | appointmentsCompleted | expectedAllowance | expectedRemaining
      ${20}                 | ${5}                 | ${3}                  | ${20}             | ${17}
      ${10}                 | ${2}                 | ${1}                  | ${10}             | ${9}
      ${15}                 | ${5}                 | ${5}                  | ${15}             | ${10}
    `(
      'shows allowance $expectedAllowance and remaining $expectedRemaining (appointmentsAllowance=$appointmentsAllowance, earlyEngagementWeeks=$earlyEngagementWeeks, completed=$appointmentsCompleted)',
      ({
        appointmentsAllowance,
        earlyEngagementWeeks,
        appointmentsCompleted,
        expectedAllowance,
        expectedRemaining,
      }) => {
        const document = renderPartial({
          currentPhase: { phase: { code: 'STD' } },
          currentYear: {
            appointments: { allowance: appointmentsAllowance, completed: appointmentsCompleted, scheduled: 0 },
          },
          earlyEngagement: { weeks: earlyEngagementWeeks },
        })

        const paragraphs = Array.from(document.querySelectorAll('p.govuk-body-l'))
        expect(paragraphs[0]?.textContent?.trim()).toBe(String(expectedAllowance))
        expect(paragraphs[1]?.textContent?.trim()).toBe(String(expectedRemaining))
      },
    )
  })

  describe('upcoming appointments', () => {
    it('displays the scheduled appointments count', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 1, weeks: 5 },
        currentYear: { appointments: { scheduled: 3 } },
      })

      const paragraphs = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(paragraphs[2]?.textContent?.trim()).toBe('3')
    })
  })

  describe('zero-denominator guard', () => {
    it('renders 0% width when earlyEngagementWeeks is 0 (Early engagement)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 3, weeks: 0 },
        currentYear: { appointments: { scheduled: 0, completed: 3 } },
      })

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar).not.toBeNull()
      expect(bar.classList.contains('appointment-progress__bar--width-0')).toBe(true)
    })

    it('renders 0% width when appointmentsAllowance equals earlyEngagementCompleted (non-early)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        currentYear: { appointments: { completed: 5, scheduled: 0 } },
        earlyEngagement: { completed: 3 },
      })

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar).not.toBeNull()
      expect(bar.classList.contains('appointment-progress__bar--width-0')).toBe(true)
    })
  })

  describe('width percent clamping', () => {
    it('clamps to 100% and uses bar-maximum class when completed exceeds allowance (Early engagement)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 7, weeks: 5 },
        currentYear: { appointments: { scheduled: 0, completed: 7 } },
      })

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar.classList.contains('appointment-progress__bar--width-100')).toBe(true)
      expect(document.querySelector('.appointment-progress__bar')).not.toBeNull()
      expect(document.querySelector('.appointment-progress__bar-maximum')).toBeNull()
    })

    it('clamps to 100% and uses bar-maximum class when completed exceeds allowance (non-early)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        currentYear: { appointments: { allowance: 10, completed: 12, scheduled: 0 } },
        earlyEngagement: { weeks: 2 },
      })

      // allowance = 10, completed = 12 → rawPercent = 120 → clamped to 100
      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar.classList.contains('appointment-progress__bar--width-100')).toBe(true)
      expect(document.querySelector('.appointment-progress__bar-maximum')).not.toBeNull()
      expect(document.querySelector('.appointment-progress__bar')).toBeNull()
    })

    it('does not use the bar-maximum class at 100% when preventConcerns is true (non-early)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        currentYear: { appointments: { allowance: 10, completed: 12, scheduled: 0 } },
        context: { preventConcerns: true },
      })

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar.classList.contains('appointment-progress__bar--width-100')).toBe(true)
      expect(document.querySelector('.appointment-progress__bar')).not.toBeNull()
      expect(document.querySelector('.appointment-progress__bar-maximum')).toBeNull()

      const labels = Array.from(document.querySelectorAll('p.govuk-body.govuk-\\!-margin-bottom-2'))
      const values = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(labels[0]?.textContent?.trim()).toBe('Maximum')
      expect(labels[1]?.textContent?.trim()).toBe('Remaining')
      expect(values[1]?.textContent?.trim()).toBe('0')
    })

    it('does not use the bar-maximum class at 100% when preventConcerns is true (Early engagement)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 5, weeks: 5 },
        currentYear: { appointments: { scheduled: 0, completed: 5 } },
        context: { preventConcerns: true },
      })

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar.classList.contains('appointment-progress__bar--width-100')).toBe(true)
      expect(document.querySelector('.appointment-progress__bar')).not.toBeNull()
      expect(document.querySelector('.appointment-progress__bar-maximum')).toBeNull()

      const values = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(values[1]?.textContent?.trim()).toBe('0')
    })
  })

  describe('remaining count clamping (Prevent over-allowance)', () => {
    it('clamps Remaining to 0 instead of going negative when completed exceeds allowance (non-early)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        currentYear: { appointments: { allowance: 10, completed: 12, scheduled: 0 } },
        context: { preventConcerns: true },
      })

      const labels = Array.from(document.querySelectorAll('p.govuk-body.govuk-\\!-margin-bottom-2'))
      const values = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(labels[1]?.textContent?.trim()).toBe('Remaining')
      expect(values[1]?.textContent?.trim()).toBe('0')
    })

    it('clamps Remaining to 0 instead of going negative when completed exceeds weeks (Early engagement)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 7, weeks: 5 },
        currentYear: { appointments: { scheduled: 0, completed: 7 } },
        context: { preventConcerns: true },
      })

      const labels = Array.from(document.querySelectorAll('p.govuk-body.govuk-\\!-margin-bottom-2'))
      const values = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(labels[1]?.textContent?.trim()).toBe('Remaining')
      expect(values[1]?.textContent?.trim()).toBe('0')
    })
  })

  describe('label text', () => {
    it('shows "Required" for the Early engagement phase (INIT)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 2, weeks: 5 },
        currentYear: { appointments: { scheduled: 0 } },
      })

      const labels = Array.from(document.querySelectorAll('p.govuk-body.govuk-\\!-margin-bottom-2'))
      expect(labels[0]?.textContent?.trim()).toBe('Required')
    })

    it('shows "Maximum" for a non-Early engagement phase (STD)', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        currentYear: { appointments: { allowance: 20, completed: 3, scheduled: 0 } },
        earlyEngagement: { weeks: 5 },
      })

      const labels = Array.from(document.querySelectorAll('p.govuk-body.govuk-\\!-margin-bottom-2'))
      expect(labels[0]?.textContent?.trim()).toBe('Maximum')
    })

    it.each`
      flag     | phase     | completed | weeks | expectedLabel
      ${true}  | ${'STD'}  | ${2}      | ${4}  | ${'Required'}
      ${true}  | ${'STD'}  | ${4}      | ${4}  | ${'Maximum'}
      ${true}  | ${'STD'}  | ${5}      | ${4}  | ${'Maximum'}
      ${false} | ${'STD'}  | ${2}      | ${4}  | ${'Maximum'}
      ${true}  | ${'INIT'} | ${4}      | ${4}  | ${'Required'}
    `(
      'shows "$expectedLabel" for phase $phase when flag=$flag and completed=$completed, weeks=$weeks',
      ({ flag, phase, completed, weeks, expectedLabel }) => {
        const document = renderPartial({
          currentPhase: { phase: { code: phase } },
          flags: { newEarlyEngagementIdentification: flag },
          earlyEngagement: { completed, weeks },
          currentYear: { appointments: { allowance: 20, completed: 5, scheduled: 0 } },
        })

        const labels = Array.from(document.querySelectorAll('p.govuk-body.govuk-\\!-margin-bottom-2'))
        expect(labels[0]?.textContent?.trim()).toBe(expectedLabel)
      },
    )
  })

  describe('completed value source by phase', () => {
    it('reads completed from params.earlyEngagement.completed for the INIT phase, ignoring currentYear.appointments.completed', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 2, weeks: 4 },
        currentYear: { appointments: { completed: 999, scheduled: 0 } },
      })

      const paragraphs = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(paragraphs[1]?.textContent?.trim()).toBe('2')

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar.classList.contains('appointment-progress__bar--width-50')).toBe(true)

      const usedText = document.querySelector('p.govuk-body')?.textContent?.trim()
      expect(usedText).toBe('2 of 4 appointments used')
    })

    it('reads completed from params.currentYear.appointments.completed for non-INIT phases, ignoring earlyEngagement.completed', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        earlyEngagement: { completed: 999, weeks: 4 },
        currentYear: { appointments: { allowance: 10, completed: 3, scheduled: 0 } },
      })

      const paragraphs = Array.from(document.querySelectorAll('p.govuk-body-l'))
      expect(paragraphs[1]?.textContent?.trim()).toBe('7')

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar.classList.contains('appointment-progress__bar--width-30')).toBe(true)

      const usedText = document.querySelector('p.govuk-body')?.textContent?.trim()
      expect(usedText).toBe('3 of 10 appointments used')
    })
  })

  describe('missing value coercion', () => {
    it('treats undefined appointmentsEarlyEngagementCompleted as 0 and renders 0% width', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { weeks: 5 },
        currentYear: { appointments: { scheduled: 0 } },
      })

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar).not.toBeNull()
      expect(bar.classList.contains('appointment-progress__bar--width-0')).toBe(true)
    })

    it('treats undefined earlyEngagementWeeks as 0 and renders 0% width', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'INIT' } },
        earlyEngagement: { completed: 3 },
        currentYear: { appointments: { scheduled: 0 } },
      })

      const bar = document.querySelector(
        '.appointment-progress__bar, .appointment-progress__bar-maximum',
      ) as HTMLElement
      expect(bar).not.toBeNull()
      expect(bar.classList.contains('appointment-progress__bar--width-0')).toBe(true)
    })
  })

  describe('optional earlyEngagement', () => {
    it.each(['STD', 'FTHRD'])(
      'does not throw and uses currentYear appointments when earlyEngagement is not returned (%s)',
      code => {
        let document: Document | undefined
        expect(() => {
          document = renderPartial({
            currentPhase: { phase: { code } },
            currentYear: { appointments: { allowance: 20, completed: 5, scheduled: 2 } },
          })
        }).not.toThrow()

        expect(document?.body.textContent).toContain('5 of 20 appointments used')
        const bar = document?.querySelector('.appointment-progress__bar') as HTMLElement
        expect(bar.classList.contains('appointment-progress__bar--width-25')).toBe(true)
      },
    )

    it('renders 0 of 0 when neither earlyEngagement nor currentYear are returned', () => {
      const document = renderPartial({ currentPhase: { phase: { code: 'STD' } } })

      expect(document.body.textContent).toContain('0 of 0 appointments used')
    })

    it('uses earlyEngagement when completed is less than weeks outside the INIT phase', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        earlyEngagement: { completed: 2, weeks: 4 },
        flags: { newEarlyEngagementIdentification: true },
        currentYear: { appointments: { allowance: 20, completed: 5, scheduled: 0 } },
      })

      expect(document.body.textContent).toContain('2 of 4 appointments used')
    })

    it('uses currentYear appointments when the newEarlyEngagementIdentification flag is off', () => {
      const document = renderPartial({
        currentPhase: { phase: { code: 'STD' } },
        earlyEngagement: { completed: 2, weeks: 4 },
        currentYear: { appointments: { allowance: 20, completed: 5, scheduled: 0 } },
      })

      expect(document.body.textContent).toContain('5 of 20 appointments used')
    })
  })
})
