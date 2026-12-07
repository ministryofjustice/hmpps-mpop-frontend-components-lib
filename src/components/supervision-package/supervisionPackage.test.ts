import nunjucks from 'nunjucks'
import { JSDOM } from 'jsdom'
import { tierTags } from '../../MPoPComponents'
import { mpopNunjucksSetup } from '../../utils/nunjucksFilters'

const env = nunjucks.configure(['src/components', 'node_modules/govuk-frontend/dist'], { autoescape: true })
mpopNunjucksSetup(env)

const renderComponent = (params = {}) => {
  const html = env.renderString(
    `{% from "supervision-package/macro.njk" import supervisionPackage %}
     {{ supervisionPackage(params) }}`,
    { params },
  )

  return new JSDOM(html).window.document
}

describe('supervision-package', () => {
  it.each`
    name             | tag                     | expectedTagText  | expectedTagClass       | expectedBodyText
    ${'provisional'} | ${tierTags.provisional} | ${'Provisional'} | ${'govuk-tag--orange'} | ${'We will calculate the supervision package once the tier is confirmed.'}
    ${'missing'}     | ${tierTags.missing}     | ${'Missing'}     | ${'govuk-tag--red'}    | ${null}
    ${'unavailable'} | ${tierTags.unavailable} | ${'Unavailable'} | ${'govuk-tag--grey'}   | ${'Tier information is currently unavailable.'}
    ${'none'}        | ${tierTags.none}        | ${null}          | ${null}                | ${null}
  `('renders the "$name" tag state', ({ name, tag, expectedTagText, expectedTagClass, expectedBodyText }) => {
    const document = renderComponent({
      tierScore: 'C',
      tag,
      historyHref: '#',
      // the provisional message is only shown for the SPNS phase
      currentPhase: { phase: { code: name === 'provisional' ? 'SPNS' : 'STD' } },
      context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    expect(document.querySelector('h3')?.textContent?.trim()).toBe('Supervision package')
    expect(document.querySelector('h4')?.getAttribute('aria-label')).toBe(
      expectedTagText ? `Tier C ${expectedTagText}` : 'Tier C',
    )
    expect(document.querySelector('a')?.textContent?.trim()).toBe('View tier change history')
    expect(document.querySelector('a')?.getAttribute('data-ai-id')).toBe('supervisionPackageTierHistoryLink')

    const tagElement = document.querySelector('.govuk-tag')

    if (expectedTagText) {
      expect(tagElement?.textContent?.trim()).toBe(expectedTagText)
      expect(tagElement?.classList.contains(expectedTagClass)).toBe(true)
      expect(tagElement?.classList.contains('supervision-package__tier-tag')).toBe(true)
    } else {
      expect(tagElement).toBeNull()
    }

    if (expectedBodyText) {
      expect(document.body.textContent).toContain(expectedBodyText)
    }
  })

  describe('created/updated text', () => {
    it('renders the "created on" text when createdAt equals updatedAt', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
        createdAt: '2026-01-15',
        updatedAt: '2026-01-15',
      })

      expect(document.body.textContent).toContain('The supervision package was created on 15 January 2026.')
      expect(document.body.textContent).not.toContain('was changed on')
    })

    it('renders the "changed on" text when createdAt does not equal updatedAt', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
        createdAt: '2026-01-15',
        updatedAt: '2026-03-20',
      })

      expect(document.body.textContent).toContain(
        'The supervision package was changed on 20 March 2026 and the appointment allowance was recalculated.',
      )
      expect(document.body.textContent).not.toContain('was created on')
    })

    it('renders the "created on" text when createdAt is present and updatedAt is absent', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
        createdAt: '2026-01-15',
      })

      expect(document.body.textContent).toContain('The supervision package was created on 15 January 2026.')
      expect(document.body.textContent).not.toContain('was changed on')
    })

    it('renders the "changed on" text when updatedAt is present and createdAt is absent', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
        updatedAt: '2026-03-20',
      })

      expect(document.body.textContent).toContain(
        'The supervision package was changed on 20 March 2026 and the appointment allowance was recalculated.',
      )
      expect(document.body.textContent).not.toContain('was created on')
    })

    it('renders neither created nor changed text when createdAt and updatedAt are absent', () => {
      const document = renderComponent({ tierScore: 'C', tag: { text: null, color: null }, historyHref: '#' })

      expect(document.body.textContent).not.toContain('was changed on')
      expect(document.body.textContent).not.toContain('was created on')
    })

    it('does not render the package creation date when phaseCode is not defined', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
        createdAt: '2026-01-15',
        updatedAt: '2026-01-15',
      })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.body.textContent).not.toContain('was created on')
      expect(document.body.textContent).not.toContain('was changed on')
    })

    it('does not render the package creation date when phaseCode is SPNS', () => {
      const document = renderComponent({
        currentPhase: { phase: { code: 'SPNS', description: 'Early engagement' } },
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: { inFlight: true, sentences: [{ supervisionPackage: { code: 'SPNS' }, isPrimarySentence: true }] },
        createdAt: '2026-01-15',
        updatedAt: '2026-01-15',
      })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.body.textContent).not.toContain('was created on')
      expect(document.body.textContent).not.toContain('was changed on')
    })
  })

  it('renders the early engagement stage when phaseName is Early engagement', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'INIT', description: 'Early engagement' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      earlyEngagement: { weeks: 5, completed: 2 },
      currentYear: { appointments: { allowance: 20, scheduled: 0, completed: 2 } },
      allAppointmentsHref: '#',
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = document.querySelectorAll('h4')
    const headingTexts = Array.from(headings).map(h => h.textContent?.trim())
    expect(headingTexts).toContain('Early engagement stage')
    expect(headingTexts).not.toContain('Stage title')
  })

  it('renders the standard supervision stage when phaseName is Standard', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'STD', description: 'Standard' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      currentYear: {
        isFirstYear: true,
        endDate: '2026-08-15',
        appointments: { allowance: 20, scheduled: 2, completed: 5 },
      },
      earlyEngagement: { weeks: 0, completed: 1 },
      allAppointmentsHref: '#',
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
    expect(headings).toContain('Supervision stage')

    expect(document.body.textContent).toContain(
      'Alex has 15 supervision appointments remaining until the supervision stage ends on 15 August 2026.',
    )
    expect(document.body.textContent).toContain('5 of 20 appointments used')
  })

  it('renders the final third stage when currentPhase.phase.code is FTHRD', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'FTHRD', description: 'Final third' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      earlyEngagement: { weeks: 3, completed: 4 },
      allAppointmentsHref: '#',
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
    expect(headings).toContain('Final third stage')
    expect(document.body.textContent).toContain('Alex is in the final third of the sentence.')
    expect(document.body.textContent).toContain(
      'Meet Alex if there is a need for responsive management, risk or enforcement activity.',
    )
  })

  it.each`
    phaseCode  | heading
    ${'STD'}   | ${'Supervision stage'}
    ${'FTHRD'} | ${'Final third stage'}
  `(
    'does not render the $heading when phase is $phaseCode and early engagement completed does not exceed weeks',
    ({ phaseCode, heading }) => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: phaseCode, description: 'Phase' } },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
        },
        currentYear: { endDate: '2026-08-15', appointments: { allowance: 20, scheduled: 2, completed: 5 } },
        earlyEngagement: { weeks: 3, completed: 2 },
        flags: { newEarlyEngagementIdentification: true },
        allAppointmentsHref: '#',
      })

      const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
      expect(headings).not.toContain(heading)
    },
  )

  it.each`
    phaseCode  | heading                | flags
    ${'STD'}   | ${'Supervision stage'} | ${undefined}
    ${'FTHRD'} | ${'Final third stage'} | ${undefined}
    ${'STD'}   | ${'Supervision stage'} | ${{ newEarlyEngagementIdentification: false }}
    ${'FTHRD'} | ${'Final third stage'} | ${{ newEarlyEngagementIdentification: false }}
  `('retains $heading with incomplete early engagement when flags=$flags', ({ phaseCode, heading, flags }) => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: phaseCode, description: 'Phase' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      currentYear: { endDate: '2026-08-15', appointments: { allowance: 20, scheduled: 2, completed: 5 } },
      earlyEngagement: { weeks: 3, completed: 2 },
      ...(flags && { flags }),
      allAppointmentsHref: '#',
    })

    const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
    expect(headings).toContain(heading)
    expect(headings).not.toContain('Early engagement stage')
  })

  it.each`
    status                | context
    ${'prevent concerns'} | ${{ preventConcerns: true }}
    ${'OPD'}              | ${{ offenderPersonalDisorderPathway: true }}
    ${'red rated IOM'}    | ${{ integratedOffenderManagementRedRated: true }}
  `('does not render the early engagement stage for $status with incomplete early engagement', ({ context }) => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'FTHRD', description: 'Phase' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
        ...context,
      },
      currentYear: { endDate: '2026-08-15', appointments: { allowance: 20, scheduled: 2, completed: 5 } },
      earlyEngagement: { weeks: 3, completed: 2 },
      flags: { newEarlyEngagementIdentification: true },
      allAppointmentsHref: '#',
    })

    const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
    expect(headings).not.toContain('Early engagement stage')
  })

  describe('optional earlyEngagement', () => {
    const renderWithPhase = (phaseCode: string, earlyEngagement?: { weeks: number; completed: number }) =>
      renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: phaseCode, description: 'Phase' } },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
        },
        currentYear: { endDate: '2026-08-15', appointments: { allowance: 20, scheduled: 2, completed: 5 } },
        allAppointmentsHref: '#',
        flags: { newEarlyEngagementIdentification: true },
        ...(earlyEngagement && { earlyEngagement }),
      })

    const getHeadings = (document: Document) =>
      Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())

    it.each`
      phaseCode  | heading
      ${'STD'}   | ${'Supervision stage'}
      ${'FTHRD'} | ${'Final third stage'}
      ${'INIT'}  | ${'Early engagement stage'}
    `('renders the $heading for phase $phaseCode when earlyEngagement is not returned', ({ phaseCode, heading }) => {
      let document: Document | undefined
      expect(() => {
        document = renderWithPhase(phaseCode)
      }).not.toThrow()

      expect(document?.querySelector('.supervision-package')).not.toBeNull()
      const headings = getHeadings(document as Document)
      expect(headings).toContain(heading)
      // only the stage for the returned phase code is displayed
      const otherHeadings = ['Supervision stage', 'Final third stage', 'Early engagement stage'].filter(
        h => h !== heading,
      )
      otherHeadings.forEach(other => expect(headings).not.toContain(other))
    })

    it.each`
      phaseCode  | heading
      ${'STD'}   | ${'Supervision stage'}
      ${'FTHRD'} | ${'Final third stage'}
    `(
      'renders the early engagement stage instead of $heading when phase is $phaseCode and completed is less than weeks',
      ({ phaseCode, heading }) => {
        const headings = getHeadings(renderWithPhase(phaseCode, { weeks: 5, completed: 2 }))

        expect(headings).toContain('Early engagement stage')
        expect(headings).not.toContain(heading)
      },
    )

    it.each`
      phaseCode  | heading
      ${'STD'}   | ${'Supervision stage'}
      ${'FTHRD'} | ${'Final third stage'}
    `('renders the $heading when phase is $phaseCode and completed is greater than weeks', ({ phaseCode, heading }) => {
      const headings = getHeadings(renderWithPhase(phaseCode, { weeks: 3, completed: 4 }))

      expect(headings).toContain(heading)
      expect(headings).not.toContain('Early engagement stage')
    })

    it.each`
      phaseCode  | heading
      ${'STD'}   | ${'Supervision stage'}
      ${'FTHRD'} | ${'Final third stage'}
    `('renders the $heading when phase is $phaseCode and completed equals weeks', ({ phaseCode, heading }) => {
      const headings = getHeadings(renderWithPhase(phaseCode, { weeks: 4, completed: 4 }))

      expect(headings).toContain(heading)
      expect(headings).not.toContain('Early engagement stage')
    })
  })

  it('shows the phase column when currentPhase.phase.code is FTHRD', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'FTHRD', description: 'Final third' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      allAppointmentsHref: '#',
    })

    expect(document.querySelector('.govuk-grid-column-one-half')).not.toBeNull()
    expect(document.querySelector('.govuk-grid-column-two-thirds')).toBeNull()
  })

  it.each`
    phaseCode
    ${'IOM'}
    ${'OPD'}
  `(
    'renders the supervision package and shows the phase column when currentPhase.phase.code is $phaseCode',
    ({ phaseCode }) => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: phaseCode, description: 'Other' } },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
        },
        allAppointmentsHref: '#',
      })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.querySelector('.govuk-grid-column-one-half')).not.toBeNull()
      expect(document.querySelector('.govuk-grid-column-two-thirds')).toBeNull()
    },
  )

  it('does not render the supervision package when currentPhase.phase.code does not match a phase column code', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'TEST', description: 'Other' } },
      context: { name: { forename: 'Alex' } },
      allAppointmentsHref: '#',
    })

    expect(document.querySelector('.supervision-package')).toBeNull()
    expect(document.querySelector('.supervision-final-third-progress')).toBeNull()
  })

  it('does not render the supervision package when context.inFlight is true if currentPhase.phase.code does not match a phase column code', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'SENT', description: 'Other' } },
      context: {
        name: { forename: 'Alex' },
        inFlight: true,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      allAppointmentsHref: '#',
    })

    expect(document.querySelector('.supervision-package')).toBeNull()
  })

  it('does not render the supervision package when context.inFlight is false and currentPhase.phase.code does not match a phase column code', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'SENT', description: 'Other' } },
      context: {
        name: { forename: 'Alex' },
        inFlight: false,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      allAppointmentsHref: '#',
    })

    expect(document.querySelector('.supervision-package')).toBeNull()
  })

  describe('currentPhase.phase.code is SPNK', () => {
    const spnkParams = {
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'SPNK', description: 'Not yet started' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      currentYear: { appointments: { allowance: 4 }, endDate: '2026-08-15' },
      oasysReviewHref: '/oasys/review/123',
      allAppointmentsHref: '#',
    }

    it('renders the supervision package in a two-thirds column, with no phase column', () => {
      const document = renderComponent(spnkParams)

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.querySelector('.govuk-grid-column-two-thirds')).not.toBeNull()
      expect(document.querySelector('.govuk-grid-column-one-half')).toBeNull()
    })

    it('does not render an "Appointments" heading or any of the phase-specific guidance', () => {
      const document = renderComponent(spnkParams)

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
      expect(headings).not.toContain('Appointments')
      expect(document.body.textContent).not.toContain('supervision appointments remaining')
    })

    it('does not render the OASys review link or confirmation text', () => {
      const document = renderComponent({ ...spnkParams, openInNewTab: true })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.querySelector('a[href="/oasys/review/123"]')).toBeNull()
      expect(document.body.textContent).not.toContain('Complete an OASys review')
      expect(document.body.textContent).not.toContain('Start an OASys review')
      expect(document.body.textContent).not.toContain(
        'Appointments do not count towards the package until it is confirmed.',
      )
    })

    it('does not render the next appointment section', () => {
      const document = renderComponent({ ...spnkParams, nextAppointment: { date: '2026-09-10' } })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.body.textContent).not.toContain('Next appointment')
    })

    it('does not render the package creation date', () => {
      const document = renderComponent({ ...spnkParams, createdAt: '2026-01-01' })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.body.textContent).not.toContain('supervision package was created')
    })

    it('does not render the action button group', () => {
      const document = renderComponent({
        ...spnkParams,
        arrangeAppointmentHref: '/arrange-appointment',
      })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    it('does not render the "View all appointments" link', () => {
      const document = renderComponent(spnkParams)

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      const links = Array.from(document.querySelectorAll('a')).map(a => a.textContent?.trim())
      expect(links).not.toContain('View all appointments')
    })
  })

  it('renders the Final Third Progress component instead of the Supervision Package when eligible', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: tierTags.none,
      historyHref: '#',
      context: {
        nationalSecurityDivision: true,
        finalThirdEligibility: {
          eligible: true,
        },
        sentences: [
          {
            supervisionPackage: { code: 'SPA' },
            type: {
              isCustodial: true,
            },
            custody: {
              finalThirdDate: '2026-11-07',
            },
            endDate: '2027-01-07',
            isPrimarySentence: true,
          },
        ],
      },
    })

    expect(document.querySelector('.supervision-final-third-progress')).not.toBeNull()
    expect(document.body.textContent).toContain('Final third progress')

    expect(document.querySelector('.supervision-package')).toBeNull()
  })

  describe('currentPhase.phase.code is SPNA', () => {
    it('still renders the Final Third Progress component when eligible', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'SPNA', description: 'Post sentence supervision' } },
        context: {
          nationalSecurityDivision: true,
          finalThirdEligibility: {
            eligible: true,
          },
          sentences: [
            {
              supervisionPackage: { code: 'SPA' },
              type: {
                isCustodial: true,
              },
              custody: {
                finalThirdDate: '2026-11-07',
              },
              endDate: '2027-01-07',
              isPrimarySentence: true,
            },
          ],
        },
      })

      expect(document.querySelector('.supervision-final-third-progress')).not.toBeNull()
      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('renders neither the Final Third Progress nor the Supervision Package when not eligible for Final Third Progress', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'SPNA', description: 'Post sentence supervision' } },
      })

      expect(document.querySelector('.supervision-final-third-progress')).toBeNull()
      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('renders neither the Final Third Progress nor the Supervision Package when currentPhase.phase.code is SPNA and nationalSecurityDivision is false', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'SPNA', description: 'Post sentence supervision' } },
        context: {
          nationalSecurityDivision: false,
        },
      })

      expect(document.querySelector('.supervision-final-third-progress')).toBeNull()
      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('renders neither the Final Third Progress nor the Supervision Package when currentPhase.phase.code is not SPNA but nationalSecurityDivision is true', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'TEST', description: 'Post sentence supervision' } },
        context: {
          nationalSecurityDivision: true,
        },
      })

      expect(document.querySelector('.supervision-final-third-progress')).toBeNull()
      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('renders the Supervision Package when currentPhase.phase.code is not SPNA and nationalSecurityDivision is false', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD', description: 'Standard' } },
        context: {
          nationalSecurityDivision: false,
          sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
        },
      })

      expect(document.querySelector('.supervision-final-third-progress')).toBeNull()
      expect(document.querySelector('.supervision-package')).not.toBeNull()
    })
  })

  describe('currentPhase.phase.code is SPNS', () => {
    const spnsParams = {
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'SPNS', description: 'Not yet started' } },
      context: {
        name: { forename: 'Alex' },
        inFlight: true,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      currentYear: { appointments: { allowance: 4 }, endDate: '2026-08-15' },
      oasysReviewHref: '/oasys/review/123',
      allAppointmentsHref: '#',
    }

    it('renders the phase column with the "Appointments" heading and the in-flight guidance', () => {
      const document = renderComponent(spnsParams)

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
      expect(headings).toContain('Appointments')
      expect(document.body.textContent).toContain(
        'Alex could have 4 supervision appointments remaining until the supervision stage ends on 15 August 2026.',
      )
      expect(document.body.textContent).toContain(
        'Appointments do not count towards the package until it is confirmed.',
      )

      expect(document.querySelector('.govuk-grid-column-one-half')).not.toBeNull()
      expect(document.querySelector('.govuk-grid-column-two-thirds')).toBeNull()
    })

    it('renders the data-under-review warning', () => {
      const document = renderComponent(spnsParams)

      const warning = document.querySelector('.govuk-warning-text')
      expect(warning?.textContent).toContain(
        'The supervision package shown may change. It is based on data that needs review.',
      )
    })

    it('renders the OASys review link even though currentPhase is present', () => {
      const document = renderComponent({ ...spnsParams, openInNewTab: true })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink).not.toBeNull()
      expect(oasysLink?.getAttribute('data-ai-id')).toBe('supervisionPackageOasysReviewLink')
      expect(oasysLink?.textContent?.trim()).toBe('Complete an OASys review (opens in new tab)')
      expect(document.body.textContent).toContain(
        'Complete an OASys review (opens in new tab) to confirm Alex\u2019s supervision package. Until then, follow national standards for appointments.',
      )
    })

    it('does not render the next appointment section', () => {
      const document = renderComponent({ ...spnsParams, nextAppointment: { date: '2026-09-10' } })

      expect(document.body.textContent).not.toContain('Next appointment')
    })

    it('does not render the action button group', () => {
      const document = renderComponent({
        ...spnsParams,
        arrangeAppointmentHref: '/arrange-appointment',
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    it('does not render the "Start an OASys review" prompt', () => {
      const document = renderComponent(spnsParams)

      expect(document.body.textContent).not.toContain('Start an OASys review')
    })

    it('sets target="_blank" and rel="noopener noreferrer" on the OASys review link when openInNewTab is true', () => {
      const document = renderComponent({ ...spnsParams, openInNewTab: true })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink?.getAttribute('target')).toBe('_blank')
      expect(oasysLink?.getAttribute('rel')).toBe('noopener noreferrer')
      expect(oasysLink?.textContent?.trim()).toBe('Complete an OASys review (opens in new tab)')
    })

    it('does not set target or rel on the OASys review link when openInNewTab is absent', () => {
      const document = renderComponent(spnsParams)

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink?.getAttribute('target')).toBe('')
      expect(oasysLink?.getAttribute('rel')).toBe('')
      expect(oasysLink?.textContent?.trim()).toBe('Complete an OASys review')
    })
  })

  it('does not render the SPNS OASys prompt or confirmation text when currentPhase is present but not SPNS', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'STD' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
      },
      oasysReviewHref: '/oasys/review/123',
    })

    expect(document.querySelector('a[href="/oasys/review/123"]')).toBeNull()
    expect(document.body.textContent).not.toContain('Complete an OASys review')
    expect(document.body.textContent).not.toContain('Appointments do not count towards the package')
  })

  it('renders the OPD stage when offenderPersonalDisorderPathway is true', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'INIT', description: 'Early engagement' } },
      context: {
        name: { forename: 'Alex' },
        offenderPersonalDisorderPathway: true,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = document.querySelectorAll('h4')
    const headingTexts = Array.from(headings).map(h => h.textContent?.trim())
    expect(headingTexts).toContain('Supervision appointments')

    expect(document.body.textContent).toContain('Alex is receiving offender personality disorder (OPD) treatment.')
    expect(document.body.textContent).toContain(
      'Alex can receive additional appointments while in treatment. Use your professional judgement to decide how many appointments are needed.',
    )
    expect(document.body.textContent).toContain(
      'When treatment ends, the supervision package is recalculated on a pro rata basis.',
    )
  })

  it('renders the Supervision appointments heading for red IOM cases', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'INIT', description: 'Early engagement' } },
      context: {
        name: { forename: 'Alex' },
        integratedOffenderManagementRedRated: true,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = document.querySelectorAll('h4')
    const headingTexts = Array.from(headings).map(h => h.textContent?.trim())
    expect(headingTexts).toContain('Supervision appointments')
  })

  it('renders the Prevent concerns guidance when context.preventConcerns is true', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'INIT', description: 'Early engagement' } },
      currentYear: { endDate: '2026-08-15', appointments: { allowance: 20, completed: 2 } },
      context: {
        name: { forename: 'Alex' },
        preventConcerns: true,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
    expect(headings).toContain('Supervision appointments')

    expect(document.body.textContent).toContain(
      'Alex has a Prevent concerns risk flag and can receive additional appointments while this flag is active.',
    )
    expect(document.body.textContent).toContain('The supervision stage ends on 15 August 2026.')
    expect(document.body.textContent).not.toContain('supervision appointments remaining')
  })

  it('renders the "Final third stage" heading when context.preventConcerns is true and phase is FTHRD', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'FTHRD', description: 'Final third' } },
      currentYear: { endDate: '2026-08-15', appointments: { allowance: 20, completed: 2 } },
      context: {
        name: { forename: 'Alex' },
        preventConcerns: true,
        sentences: [{ supervisionPackage: { code: 'FTHRD' }, isPrimarySentence: true }],
      },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
    expect(headings).toContain('Final third stage')
    expect(headings).not.toContain('Supervision appointments')
  })

  it('renders the Prevent concerns guidance instead of the OPD guidance when both are true', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'INIT', description: 'Early engagement' } },
      currentYear: { endDate: '2026-08-15', appointments: { allowance: 20, completed: 2 } },
      context: {
        name: { forename: 'Alex' },
        preventConcerns: true,
        offenderPersonalDisorderPathway: true,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
    })

    expect(document.body.textContent).toContain('Alex has a Prevent concerns risk flag')
    expect(document.body.textContent).not.toContain('offender personality disorder (OPD) treatment')
  })

  it('renders the "Supervision stage" heading when the sentence is at large', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'STD', description: 'Standard' } },
      currentYear: { appointments: { allowance: 20, scheduled: 0, completed: 2 } },
      context: {
        name: { forename: 'Alex' },
        sentences: [
          { supervisionPackage: { code: 'INIT' }, custody: { location: { code: 'UATLRG' } }, isPrimarySentence: true },
        ],
      },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = document.querySelectorAll('h4')
    const headingTexts = Array.from(headings).map(h => h.textContent?.trim())
    expect(headingTexts).toContain('Supervision stage')
    expect(headingTexts).not.toContain('Standard stage')
  })

  it('renders the "Supervision stage" heading when the sentence is in custody', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'STD', description: 'Standard' } },
      currentYear: { appointments: { allowance: 20, scheduled: 0, completed: 2 } },
      context: {
        name: { forename: 'Alex' },
        sentences: [
          {
            supervisionPackage: { code: 'INIT' },
            custody: { status: { code: 'D', description: 'Recalled' } },
            isPrimarySentence: true,
          },
        ],
      },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    const headings = document.querySelectorAll('h4')
    const headingTexts = Array.from(headings).map(h => h.textContent?.trim())
    expect(headingTexts).toContain('Supervision stage')
    expect(headingTexts).not.toContain('Standard stage')
  })

  it('renders the OPD stage instead of early engagement when both offenderPersonalDisorderPathway and currentPhase.phase.code INIT are true', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'INIT', description: 'Early engagement' } },
      context: {
        name: { forename: 'Alex' },
        offenderPersonalDisorderPathway: true,
        sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
      },
      earlyEngagement: { weeks: 5, completed: 2 },
      currentYear: { appointments: { allowance: 20, scheduled: 0, completed: 2 } },
    })

    expect(document.body.textContent).not.toContain('You should see Alex every week')
    expect(document.body.textContent).toContain('is receiving offender personality disorder (OPD) treatment.')
  })

  it('does not render the no end date stage when context.liferCategory.code does not match a lifer category code', () => {
    const document = renderComponent({
      tierScore: 'C',
      tag: { text: null, color: null },
      historyHref: '#',
      currentPhase: { phase: { code: 'INIT', description: 'Early engagement' } },
      context: {
        name: { forename: 'Alex' },
        liferCategory: { code: 'LF99' },
        sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
      },
      earlyEngagement: { weeks: 5, completed: 2 },
      currentYear: { appointments: { allowance: 20, scheduled: 0, completed: 2 } },
    })

    expect(document.body.textContent).not.toContain('There is no supervision end date.')
    const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
    expect(headings).toContain('Early engagement stage')
  })

  describe('OASys review prompt', () => {
    it('renders the OASys review link when currentPhase is absent', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
        openInNewTab: true,
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink).not.toBeNull()
      expect(oasysLink?.getAttribute('data-ai-id')).toBe('supervisionPackageOasysReviewLink')
      expect(oasysLink?.textContent?.trim()).toBe('Start an OASys review (opens in new tab)')
      expect(document.body.textContent).toContain(
        'Start an OASys review (opens in new tab) to confirm Alex\u2019s supervision package. Until then, follow national standards for appointments.',
      )
    })

    it('renders the provisional tier OASys review text when currentPhase is absent and provisional is true', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.provisional,
        historyHref: '#',
        provisional: true,
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink).not.toBeNull()
      expect(oasysLink?.getAttribute('data-ai-id')).toBe('supervisionPackageOasysReviewLink')
      expect(document.body.textContent).toContain(
        'Complete an OASys review. This confirms Alex’s tier so we can calculate the supervision package.',
      )
    })

    it('renders the provisional tier OASys review text when currentPhase is absent and tierScore is MISSING', () => {
      const document = renderComponent({
        tierScore: 'MISSING',
        tag: tierTags.missing,
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink).not.toBeNull()
      expect(document.body.textContent).toContain(
        'Complete an OASys review. This confirms Alex’s tier so we can calculate the supervision package',
      )
    })

    it('does not render the OASys review link when currentPhase is present', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      expect(document.querySelector('a[href="/oasys/review/123"]')).toBeNull()
      expect(document.body.textContent).not.toContain('Start an OASys review')
    })

    it('renders the OASys review link and full-width layout when currentPhase is null', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: null,
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
        openInNewTab: true,
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink).not.toBeNull()
      expect(oasysLink?.textContent?.trim()).toBe('Start an OASys review (opens in new tab)')

      expect(document.querySelector('.govuk-grid-column-full')).not.toBeNull()
      expect(document.querySelector('.govuk-grid-column-one-half')).toBeNull()
      expect(document.querySelector('.govuk-grid-column-two-thirds')).toBeNull()

      expect(document.body.textContent).not.toContain('Next appointment')
      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    it('renders the "Start an OASys review" wording rather than "Complete an OASys review" when currentPhase is absent and tier is not provisional or missing', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      expect(document.body.textContent).not.toContain('Complete an OASys review')
      expect(document.body.textContent).toContain(
        'Start an OASys review to confirm Alex\u2019s supervision package. Until then, follow national standards for appointments.',
      )
    })

    it('renders the OASys review link with the exact href provided', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/456',
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/456"]')
      expect(oasysLink).not.toBeNull()
    })

    it('renders the "Start an OASys review" wording when tierScore is absent and tier is not provisional or missing', () => {
      const document = renderComponent({
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      expect(document.body.textContent).toContain(
        'Start an OASys review to confirm Alex\u2019s supervision package. Until then, follow national standards for appointments.',
      )
    })

    it('does not render the OASys review link when context.inFlight is false and currentPhase.phase.code is SPNS', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'SPNS' } },
        context: {
          name: { forename: 'Alex' },
          inFlight: false,
          sentences: [{ supervisionPackage: { code: 'SPNS' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      expect(document.querySelector('a[href="/oasys/review/123"]')).toBeNull()
      expect(document.body.textContent).not.toContain('Start an OASys review')
      expect(document.body.textContent).not.toContain('Complete an OASys review')
    })

    it('does not render the OASys review link when context.inFlight is false and currentPhase is absent', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: false,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      expect(document.querySelector('a[href="/oasys/review/123"]')).toBeNull()
      expect(document.body.textContent).not.toContain('Start an OASys review')
      expect(document.body.textContent).not.toContain('Complete an OASys review')
    })

    it('does not render the OASys review link when oasysReviewHref is absent', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
      })

      expect(document.body.textContent).not.toContain('Start an OASys review')
    })

    it('sets target="_blank" and rel="noopener noreferrer" on the OASys review link when openInNewTab is true', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
        openInNewTab: true,
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink?.getAttribute('target')).toBe('_blank')
      expect(oasysLink?.getAttribute('rel')).toBe('noopener noreferrer')
      expect(oasysLink?.textContent?.trim()).toBe('Start an OASys review (opens in new tab)')
    })

    it('does not set target or rel on the OASys review link when openInNewTab is false', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
        openInNewTab: false,
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink?.getAttribute('target')).toBe('')
      expect(oasysLink?.getAttribute('rel')).toBe('')
      expect(oasysLink?.textContent?.trim()).toBe('Start an OASys review')
    })

    it('does not set target or rel on the OASys review link when openInNewTab is absent', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          inFlight: true,
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        oasysReviewHref: '/oasys/review/123',
      })

      const oasysLink = document.querySelector('a[href="/oasys/review/123"]')
      expect(oasysLink?.getAttribute('target')).toBe('')
      expect(oasysLink?.getAttribute('rel')).toBe('')
      expect(oasysLink?.textContent?.trim()).toBe('Start an OASys review')
    })
  })

  describe('next appointment', () => {
    it('renders the next appointment details when date, startTime, type description and href are present', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        nextAppointment: {
          date: '2026-08-13',
          startTime: '12:00:00',
          type: { code: 'COAP', description: 'Planned Office Visit (NS)' },
        },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
        nextAppointmentHref: '/appointments/123',
      })

      const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
      expect(headings).toContain('Next appointment')

      const appointmentLink = document.querySelector('a[href="/appointments/123"]')
      expect(appointmentLink).not.toBeNull()
      expect(appointmentLink?.textContent?.trim()).toBe('Planned office visit (NS): Thursday 13 Aug at 12pm')

      expect(document.body.textContent).not.toContain('No appointments scheduled')
    })

    it('renders "No appointments scheduled" when nextAppointment is absent', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
      })

      const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
      expect(headings).toContain('Next appointment')
      expect(document.body.textContent).toContain('No appointments scheduled')
    })

    it('renders "No appointments scheduled" when nextAppointment is missing required fields', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        nextAppointment: { date: '2026-08-13', type: { description: 'Home visit' } },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
        },
      })

      const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
      expect(headings).toContain('Next appointment')
      expect(document.body.textContent).toContain('No appointments scheduled')
    })
  })

  it('hides the tier score when tierScore is MISSING', () => {
    const document = renderComponent({
      tierScore: 'MISSING',
      tag: tierTags.missing,
      historyHref: '#',
      currentPhase: { phase: { code: 'STD' } },
      context: {
        name: { forename: 'Alex' },
        sentences: [{ supervisionPackage: { code: 'INNIT' }, isPrimarySentence: true }],
      },
    })

    expect(document.querySelector('.supervision-package')).not.toBeNull()
    expect(document.querySelector('h3')?.textContent?.trim()).toBe('Supervision package')
    expect(document.querySelector('h4')?.getAttribute('aria-label')).toBe('Tier Missing')

    const tagElement = document.querySelector('.govuk-tag')
    expect(tagElement?.textContent?.trim()).toBe('Missing')
    expect(tagElement?.classList.contains('govuk-tag--red')).toBe(true)
  })

  describe('breach warning text', () => {
    it('renders the warning text when the sentences are in breach', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INNIT' }, inBreach: true, isPrimarySentence: true }],
        },
      })

      const warningText = document.querySelector('.govuk-warning-text__text')
      expect(warningText).not.toBeNull()
      expect(warningText?.textContent?.trim()).toContain(
        'Alex is in breach. You should continue to offer appointments.',
      )
    })

    it('does not render the warning text when no sentences are in breach', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'SPA' }, inBreach: false, isPrimarySentence: true }],
        },
      })

      expect(document.querySelector('.govuk-warning-text')).toBeNull()
    })

    it('does not render the warning text when context.sentences is absent', () => {
      const document = renderComponent({ tierScore: 'C', tag: tierTags.none, historyHref: '#' })

      expect(document.querySelector('.govuk-warning-text')).toBeNull()
    })
  })

  describe('error warning text', () => {
    it('renders the warning text when status is 500', () => {
      const document = renderComponent({ tierScore: 'C', tag: tierTags.none, historyHref: '#', status: 500 })

      const warningText = document.querySelector('.govuk-warning-text__text')
      expect(warningText).not.toBeNull()
      expect(warningText?.textContent?.trim()).toContain(
        'Supervision package information is currently unavailable while the package is being recalculated.',
      )
    })

    it('does not render the warning text when status is not 500', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
        status: 200,
      })

      expect(document.querySelector('.govuk-warning-text')).toBeNull()
    })

    it('does not render the tier heading when status is 500', () => {
      const document = renderComponent({ tierScore: 'C', tag: tierTags.none, historyHref: '#', status: 500 })

      expect(document.querySelector('h4')).toBeNull()
    })

    it('renders the supervision package block when status is 500 even though isSupervisionPackage would otherwise be false', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'SPNA' } },
        status: 500,
      })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
    })

    it('does not render the supervision package block when status is not 500 and isSupervisionPackage is false', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'SPNA' } },
        status: 200,
      })

      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('renders the "app-tier-header" heading row when status is 500 even though standardAppointmentsComplete and hasSpecialStatus are false', () => {
      const document = renderComponent({ tierScore: 'C', tag: tierTags.none, historyHref: '#', status: 500 })

      expect(document.querySelector('.app-tier-header h3')?.textContent?.trim()).toBe('Supervision package')
    })

    it('does not render the tier change history link when historyHref is present and status is 500', () => {
      const document = renderComponent({ tierScore: 'C', tag: tierTags.none, historyHref: '#', status: 500 })

      expect(document.querySelector('a')).toBeNull()
    })

    it('renders the tier change history link when historyHref is present and status is not 500', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
        status: 200,
      })

      expect(document.querySelector('a')?.textContent?.trim()).toBe('View tier change history')
    })
  })

  describe('button group', () => {
    const findButton = (document: Document, text: string) =>
      Array.from(document.querySelectorAll('.govuk-button-group a')).find(a => a.textContent?.trim() === text)

    it('renders no button group when arrangeAppointmentHref, crn and deliusBaseURL are absent', () => {
      const document = renderComponent({ tierScore: 'C', tag: tierTags.none, historyHref: '#' })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    it('renders only the "Arrange an appointment" button when only arrangeAppointmentHref is provided', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        arrangeAppointmentHref: '/arrange-appointment',
        context: { sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }] },
      })

      expect(document.querySelector('.govuk-button-group')).not.toBeNull()

      const arrangeButton = findButton(document, 'Arrange an appointment')
      expect(arrangeButton?.getAttribute('href')).toBe('/arrange-appointment')

      expect(findButton(document, 'Update risk flags on NDelius')).toBeUndefined()
    })

    it('does not render the "Update risk flags on NDelius" button when crn, deliusBaseURL are provided and the person is in custody', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        crn: 'X123456',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        context: {
          sentences: [{ custody: { status: { code: 'D', description: 'Custody' } }, isPrimarySentence: true }],
        },
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
      expect(findButton(document, 'Update risk flags on NDelius')).toBeUndefined()
    })

    it('does not render the "Update risk flags on NDelius" button when crn, deliusBaseURL are provided and the person is at large', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        crn: 'X123456',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        context: {
          sentences: [{ custody: { location: { code: 'UATLRG' } }, isPrimarySentence: true }],
        },
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
      expect(findButton(document, 'Update risk flags on NDelius')).toBeUndefined()
    })

    it('renders only the "Update risk flags on NDelius" button when crn and deliusBaseURL are provided and the person is not in custody or at large', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        crn: 'X123456',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        context: {
          sentences: [
            {
              supervisionPackage: { code: 'INIT' },
              custody: { status: { code: 'B', description: 'Bailed' } },
              isPrimarySentence: true,
            },
          ],
        },
      })

      expect(document.querySelector('.govuk-button-group')).not.toBeNull()

      expect(findButton(document, 'Arrange an appointment')).toBeUndefined()

      const updateRiskButton = findButton(document, 'Update risk flags on NDelius')
      expect(updateRiskButton?.getAttribute('href')).toBe(
        'https://ndelius.test.probation.service.justice.gov.uk/NDelius-war/delius/JSP/deeplink.xhtml?component=RegisterSummary&CRN=X123456',
      )
    })

    it('renders no button group when arrangeAppointmentHref, crn and deliusBaseURL are all provided but the person is in custody', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        arrangeAppointmentHref: '/arrange-appointment',
        crn: 'X123456',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        context: {
          sentences: [{ custody: { status: { code: 'D', description: 'Custody' } }, isPrimarySentence: true }],
        },
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
      expect(findButton(document, 'Arrange an appointment')).toBeUndefined()
      expect(findButton(document, 'Update risk flags on NDelius')).toBeUndefined()
    })

    it('renders no button group when arrangeAppointmentHref, crn and deliusBaseURL are all provided but the person is at large', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        arrangeAppointmentHref: '/arrange-appointment',
        crn: 'X123456',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        context: {
          sentences: [{ custody: { location: { code: 'UATLRG' } }, isPrimarySentence: true }],
        },
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
      expect(findButton(document, 'Arrange an appointment')).toBeUndefined()
      expect(findButton(document, 'Update risk flags on NDelius')).toBeUndefined()
    })

    it('renders both buttons when arrangeAppointmentHref, crn and deliusBaseURL are provided and the person is not in custody or at large', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        currentPhase: { phase: { code: 'STD' } },
        arrangeAppointmentHref: '/arrange-appointment',
        crn: 'X123456',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        context: {
          sentences: [
            {
              supervisionPackage: { code: 'INIT' },
              custody: { status: { code: 'B', description: 'Bailed' } },
              isPrimarySentence: true,
            },
          ],
        },
      })

      expect(findButton(document, 'Arrange an appointment')).not.toBeUndefined()
      expect(findButton(document, 'Update risk flags on NDelius')).not.toBeUndefined()
    })

    it('does not render the "Update risk flags on NDelius" button when only crn is provided', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        crn: 'X123456',
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
      expect(findButton(document, 'Update risk flags on NDelius')).toBeUndefined()
    })

    it('does not render the "Update risk flags on NDelius" button when only deliusBaseURL is provided', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: tierTags.none,
        historyHref: '#',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
      })

      expect(document.querySelector('.govuk-button-group')).toBeNull()
      expect(findButton(document, 'Update risk flags on NDelius')).toBeUndefined()
    })
  })

  describe('provisional tier', () => {
    const provisionalTierParams = {
      provisional: true,
      tierScore: 'C',
      tag: tierTags.provisional,
      historyHref: '#',
      currentPhase: { phase: { code: 'SPNK', description: 'Not yet known' } },
      context: {
        name: { forename: 'Alex' },
        inFlight: true,
        sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
      },
      createdAt: '2026-01-15',
      updatedAt: '2026-01-15',
      nextAppointment: { date: '2026-09-10' },
      arrangeAppointmentHref: '/arrange-appointment',
    }

    it('still renders the supervision package and the tier tag', () => {
      const document = renderComponent(provisionalTierParams)

      expect(document.querySelector('.supervision-package')).not.toBeNull()
      const tagElement = document.querySelector('.govuk-tag')
      expect(tagElement?.textContent?.trim()).toBe('Provisional')
    })

    it('renders the provisional message when the phase is SPNS', () => {
      const document = renderComponent({
        ...provisionalTierParams,
        currentPhase: { phase: { code: 'SPNS', description: 'Not yet known' } },
      })

      expect(document.body.textContent).toContain(
        'We will calculate the supervision package once the tier is confirmed.',
      )
    })

    // Regression test: the message must only show for SPNS, not for any other phase
    it.each(['SPNK', 'STD', 'INIT'])('does not render the provisional message when the phase is %s', code => {
      const document = renderComponent({
        ...provisionalTierParams,
        currentPhase: { phase: { code, description: 'Phase' } },
      })

      expect(document.body.textContent).not.toContain(
        'We will calculate the supervision package once the tier is confirmed.',
      )
    })

    it('does not render the provisional message when there is no current phase', () => {
      const document = renderComponent({ ...provisionalTierParams, currentPhase: undefined })

      expect(document.body.textContent).not.toContain(
        'We will calculate the supervision package once the tier is confirmed.',
      )
    })

    it('does not render the package created/changed text', () => {
      const document = renderComponent(provisionalTierParams)

      expect(document.body.textContent).not.toContain('was created on')
      expect(document.body.textContent).not.toContain('was changed on')
    })

    it('does not render the next appointment section', () => {
      const document = renderComponent(provisionalTierParams)

      const headings = Array.from(document.querySelectorAll('h4')).map(h => h.textContent?.trim())
      expect(headings).not.toContain('Next appointment')
      expect(document.body.textContent).not.toContain('No appointments scheduled')
    })

    it('does not render the action button group', () => {
      const document = renderComponent(provisionalTierParams)

      expect(document.querySelector('.govuk-button-group')).toBeNull()
    })

    it('still renders the tier change history link', () => {
      const document = renderComponent(provisionalTierParams)

      const historyLink = document.querySelector('a[data-ai-id="supervisionPackageTierHistoryLink"]')
      expect(historyLink?.textContent?.trim()).toBe('View tier change history')
    })
  })

  describe('sentence state rules', () => {
    it('does not render the supervision package if there are no sentences and no currentPhase', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: { name: { forename: 'Alex' } },
      })

      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('does not render the supervision package if there are no sentences and currentPhase.phase.code is SPNS', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'SPNS', description: 'Not yet started' } },
        context: { name: { forename: 'Alex' } },
      })

      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('does not render the supervision package when there is no sentence and currentPhase.phase.code is not SPNS', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        currentPhase: { phase: { code: 'STD', description: 'Standard' } },
        context: { name: { forename: 'Alex' } },
      })

      expect(document.querySelector('.supervision-package')).toBeNull()
    })

    it('renders the supervision package when there is a sentence and no currentPhase', () => {
      const document = renderComponent({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        context: {
          name: { forename: 'Alex' },
          sentences: [{ supervisionPackage: { code: 'INIT' }, isPrimarySentence: true }],
        },
      })

      expect(document.querySelector('.supervision-package')).not.toBeNull()
    })
  })
})
