import nunjucks from 'nunjucks'
import { JSDOM } from 'jsdom'
import { mpopNunjucksSetup } from '../../utils/nunjucksFilters'

const env = nunjucks.configure(['src/components'], { autoescape: true })
mpopNunjucksSetup(env)

const renderComponent = (params = {}) => {
  const html = env.renderString(
    `{% from "widget/macro.njk" import widget %}
     {{ widget(params) }}`,
    { params },
  )

  return new JSDOM(html).window.document
}

const renderWithCaller = (params = {}) => {
  const html = env.renderString(
    `{% from "widget/macro.njk" import widget %}
     {% call widget(params) %}<p data-qa="caller">Caller content</p>{% endcall %}`,
    { params },
  )

  return new JSDOM(html).window.document
}

describe('widget', () => {
  it('renders the title text and heading', () => {
    const document = renderComponent({ titleText: 'Appointments', heading: '3 upcoming' })

    expect(document.querySelector('.widget-title-text')?.textContent?.trim()).toBe('Appointments')
    expect(document.querySelector('.widget-info')?.textContent?.trim()).toBe('3 upcoming')
    expect(document.querySelector('.widget-info')?.tagName).toBe('H2')
  })

  it('applies the colour modifier to the container, title container and title text', () => {
    const document = renderComponent({ color: 'blue' })

    expect(document.querySelector('.widget-container--blue')).not.toBeNull()
    expect(document.querySelector('.widget-title-container--blue')).not.toBeNull()
    expect(document.querySelector('.widget-title-text--blue')).not.toBeNull()
  })

  it('renders plain text in the content area', () => {
    const document = renderComponent({ text: 'Some text' })

    expect(document.querySelector('.widget-content')?.textContent?.trim()).toBe('Some text')
  })

  it('escapes text', () => {
    const document = renderComponent({ text: '<b>bold</b>' })

    const content = document.querySelector('.widget-content')
    expect(content?.querySelector('b')).toBeNull()
    expect(content?.textContent?.trim()).toBe('<b>bold</b>')
  })

  it('renders html unescaped', () => {
    const document = renderComponent({ html: '<strong data-qa="html">Bold</strong>' })

    expect(document.querySelector('.widget-content [data-qa="html"]')?.textContent).toBe('Bold')
  })

  it('prefers html over text', () => {
    const document = renderComponent({ html: '<span>HTML</span>', text: 'Text' })

    expect(document.querySelector('.widget-content')?.textContent?.trim()).toBe('HTML')
  })

  it('renders caller content in preference to html and text', () => {
    const document = renderWithCaller({ html: '<span>HTML</span>', text: 'Text' })

    expect(document.querySelector('.widget-content [data-qa="caller"]')?.textContent).toBe('Caller content')
    expect(document.querySelector('.widget-content')?.textContent).not.toContain('HTML')
    expect(document.querySelector('.widget-content')?.textContent).not.toContain('Text')
  })
})
