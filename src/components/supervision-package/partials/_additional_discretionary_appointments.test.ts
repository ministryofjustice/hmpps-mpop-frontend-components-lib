import nunjucks from 'nunjucks'
import { JSDOM } from 'jsdom'
import { mpopNunjucksSetup } from '../../../utils/nunjucksFilters'

const env = nunjucks.configure(['src/components', 'node_modules/govuk-frontend/dist'], { autoescape: true })
mpopNunjucksSetup(env)

const renderPartial = (params = {}) => {
  const html = env.render('supervision-package/partials/_additional_discretionary_appointments.njk', { params })
  return new JSDOM(html).window.document
}

const findParagraph = (document: Document) =>
  Array.from(document.querySelectorAll('p.govuk-body')).find(p => p.textContent?.includes('discretionary appointments'))

const eligibleContext = { name: { forename: 'Alex' }, gender: 'Female' }

describe('_additional_discretionary_appointments partial', () => {
  it('shows the guidance for an eligible woman', () => {
    const document = renderPartial({ tierScore: 'C', context: eligibleContext })

    expect(findParagraph(document)?.textContent).toContain(
      'As a woman in tier C, Alex can have up to 5 additional discretionary appointments.',
    )
  })

  it.each(['C', 'D', 'E', 'F', 'G'])('shows the guidance for eligible tier %s', tierScore => {
    const document = renderPartial({ tierScore, context: eligibleContext })

    expect(findParagraph(document)?.textContent).toContain(`As a woman in tier ${tierScore}, Alex`)
  })

  it('shows the guidance when removeWomenCasesExtraAppt flag is false', () => {
    const document = renderPartial({
      tierScore: 'C',
      context: eligibleContext,
      flags: { removeWomenCasesExtraAppt: false },
    })

    expect(findParagraph(document)).toBeDefined()
  })

  it('shows the guidance when flags are not provided', () => {
    const document = renderPartial({ tierScore: 'C', context: eligibleContext })

    expect(findParagraph(document)).toBeDefined()
  })

  it('hides the guidance when removeWomenCasesExtraAppt flag is true', () => {
    const document = renderPartial({
      tierScore: 'C',
      context: eligibleContext,
      flags: { removeWomenCasesExtraAppt: true },
    })

    expect(findParagraph(document)).toBeUndefined()
  })

  it('hides the guidance when gender is not Female', () => {
    const document = renderPartial({ tierScore: 'C', context: { ...eligibleContext, gender: 'Male' } })

    expect(findParagraph(document)).toBeUndefined()
  })

  it.each(['A', 'B'])('hides the guidance when tierScore is %s', tierScore => {
    const document = renderPartial({ tierScore, context: eligibleContext })

    expect(findParagraph(document)).toBeUndefined()
  })

  it('hides the guidance when tierScore is missing', () => {
    const document = renderPartial({ context: eligibleContext })

    expect(findParagraph(document)).toBeUndefined()
  })

  it('hides the guidance when integratedOffenderManagementRedRated is true', () => {
    const document = renderPartial({
      tierScore: 'C',
      context: { ...eligibleContext, integratedOffenderManagementRedRated: true },
    })

    expect(findParagraph(document)).toBeUndefined()
  })

  it('hides the guidance when context is missing', () => {
    const document = renderPartial({ tierScore: 'C' })

    expect(findParagraph(document)).toBeUndefined()
  })
})
