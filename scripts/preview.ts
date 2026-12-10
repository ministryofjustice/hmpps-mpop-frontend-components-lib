/* eslint-disable no-console */

import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import nunjucks from 'nunjucks'
import sass from 'sass'
import { arnsNunjucksSetup } from '@ministryofjustice/hmpps-arns-frontend-components-lib'
import { yearsSince } from '../src/utils/yearsSince'
import { mpopNunjucksSetup } from '../src/utils/nunjucksFilters'

const previewCss = sass.compile(fileURLToPath(new URL('./preview.scss', import.meta.url)), {
  loadPaths: [process.cwd(), 'node_modules'],
  // The library (and govuk-frontend itself) still uses the legacy @import syntax throughout,
  // so this is expected noise rather than something to fix here.
  silenceDeprecations: ['import'],
}).css

const env = nunjucks.configure(
  [
    'src/components',
    'node_modules/govuk-frontend/dist',
    'node_modules/@ministryofjustice/frontend',
    'node_modules/@ministryofjustice/hmpps-arns-frontend-components-lib/dist/',
  ],
  {
    autoescape: true,
  },
)

mpopNunjucksSetup(env)
arnsNunjucksSetup(env)

const previewAge = yearsSince('1990-01-15')

// COMPONENT filters which top-level sections are shown, e.g:
//   npm run preview
//   COMPONENT=supervision-package npm run preview
//   COMPONENT=supervision-package,supervision-package-summary npm run preview
// Valid values: pop-header, person-header, user-navigation, risk-flag-badge, widget, supervision-package, supervision-package-summary
// Leave COMPONENT unset (or empty) to show everything, as before.
const validComponents = [
  'pop-header',
  'person-header',
  'user-navigation',
  'risk-flag-badge',
  'widget',
  'supervision-package',
  'supervision-package-summary',
]
const requestedComponents = (process.env.COMPONENT ?? '')
  .split(',')
  .map(component => component.trim().toLowerCase())
  .filter(Boolean)

const unknownComponents = requestedComponents.filter(component => !validComponents.includes(component))
if (unknownComponents.length) {
  throw new Error(
    `Unknown COMPONENT value(s): ${unknownComponents.join(', ')}. Valid values: ${validComponents.join(', ')}`,
  )
}

const showAllComponents = requestedComponents.length === 0
const showPopHeader = showAllComponents || requestedComponents.includes('pop-header')
const showPersonHeader = showAllComponents || requestedComponents.includes('person-header')
const showUserNavigation = showAllComponents || requestedComponents.includes('user-navigation')
const showSupervisionPackage = showAllComponents || requestedComponents.includes('supervision-package')
const showSupervisionPackageSummary = showAllComponents || requestedComponents.includes('supervision-package-summary')
const showRiskFlagBadge = showAllComponents || requestedComponents.includes('risk-flag-badge')
const showWidget = showAllComponents || requestedComponents.includes('widget')

// Widget content is passed in as HTML, so these cover the shapes it can take: one paragraph, two paragraphs, a list.
// Each example is rendered up front (the preview is a static file) and the buttons toggle which is visible.
const widgetExamples = [
  {
    id: 'recalled',
    label: 'Recalled (1 paragraph)',
    colour: 'yellow',
    heading: 'Recalled',
    html: '<p>Charlie has been recalled. Their appointments are paused.</p>',
  },
  {
    id: 'in-breach',
    label: 'In breach (1 paragraph)',
    colour: 'yellow',
    heading: 'In breach',
    html: '<p>Charlie was breached on 12 May 2026 but you should continue to offer supervision appointments.</p>',
  },
  {
    id: 'reduced-contact',
    label: 'Reduced contact expected (2 paragraphs)',
    colour: 'grey',
    heading: 'Reduced contact expected',
    html: '<p>Charlie has completed their supervision stage.</p><p>Use your professional judgement to decide whether you need to meet with them.</p>',
  },
  {
    id: 'increased',
    label: 'Appointments increased (2 paragraphs)',
    colour: 'purple',
    heading: 'Appointments increased',
    html: '<p>A change to tier A has increased Charlie’s maximum number of supervision appointments to 48.</p><p>They’ve attended 9 appointments and now have up to 39 available.</p>',
  },
  {
    id: 'reduced',
    label: 'Appointments reduced (2 paragraphs)',
    colour: 'purple',
    heading: 'Appointments reduced',
    html: '<p>A change to tier B has reduced Charlie’s maximum number of supervision appointments to 36.</p><p>They’ve attended 9 appointments and now have up to 27 available.</p>',
  },
  {
    id: 'no-appointments-remaining',
    label: 'No appointments remaining (list)',
    colour: 'red',
    heading: 'No appointments remaining',
    html: '<p>You can still record:</p><ul><li>responsive management</li><li>keeping in touch</li><li>enforcement activity</li><li>contingency appointments to manage emerging risk or other exceptional circumstances</li></ul>',
  },
]

const widgetParamsJson = widgetExamples.map(example => ({
  ...example,
  json: JSON.stringify(
    { color: example.colour, titleText: 'Appointment guidance', heading: example.heading, html: example.html },
    null,
    2,
  ),
}))

const widgetMenuItems = widgetParamsJson.map(example => ({
  text: example.label,
  attributes: { 'data-widget-example': example.id },
}))

console.info(
  showAllComponents
    ? 'Showing all components (set COMPONENT=... to filter, e.g. COMPONENT=supervision-package npm run preview)'
    : `Showing: ${requestedComponents.join(', ')}`,
)

// The preview is opened from disk, where ES module imports are blocked, so inline the component JS
const personHeaderJs = `${fs.readFileSync('src/assets/js/person-header.js', 'utf8').replace(/^export /gm, '')}\ninit()`

const html = env.renderString(
  `
{% from "supervision-package/macro.njk" import supervisionPackage %}
{% from "pop-header/macro.njk" import popHeader %}
{% from "supervision-package-summary/macro.njk" import supervisionPackageSummary %}
{% from "person-header/macro.njk" import personHeader %}
{% from "user-navigation/macro.njk" import userNavigation %}
{% from "person-header-banner/macro.njk" import personHeaderBanner %}
{% from "person-header-risks/macro.njk" import personHeaderRisks %}
{% from "person-header-errors/macro.njk" import personHeaderErrors %}
{% from "risk-flag-badge/macro.njk" import riskFlagBadge %}
{% from "widget/macro.njk" import widget %}
{% from "moj/components/button-menu/macro.njk" import mojButtonMenu %}

<!DOCTYPE html>
<html lang="en" class="govuk-template">
<head>
  <meta charset="utf-8">
  <title>MPoP Component Scenarios</title>

  <link
    rel="stylesheet"
    href="https://cdn.jsdelivr.net/npm/govuk-frontend@6.2.0/dist/govuk/govuk-frontend.min.css"
  >
  <link
    rel="stylesheet"
    href="https://cdn.jsdelivr.net/npm/@ministryofjustice/frontend@12.0.0/moj/moj-frontend.min.css"
  >
  <style>${previewCss}</style>
</head>

<body class="govuk-template__body">
  <script>document.body.className += ' js-enabled' + ('noModule' in HTMLScriptElement.prototype ? ' govuk-frontend-supported' : '')</script>
  <main class="govuk-main-wrapper">
    <div class="govuk-width-container">
      <h1 class="govuk-heading-l">MPoP Component Scenarios</h1>

      <p class="govuk-body">
        This page shows how MPoP components behave across different scenarios using mock data and the real component code.
      </p>

      <div class="govuk-button-group">
        <button type="button" class="govuk-button govuk-button--secondary" data-module="govuk-button" id="reveal-all-json">Reveal all JSON</button>
        <button type="button" class="govuk-button govuk-button--secondary" data-module="govuk-button" id="hide-all-json">Hide all JSON</button>
      </div>

      <nav class="govuk-body" aria-label="Contents">
        <h2 class="govuk-heading-m">Contents</h2>
        <ul class="govuk-list govuk-list--bullet">
          {% if showPopHeader %}<li><a class="govuk-link" href="#pop-header">PoP Header</a></li>{% endif %}
          {% if showPersonHeader %}<li><a class="govuk-link" href="#person-header">Person Header</a>
            <ul class="govuk-list govuk-list--bullet">
              <li><a class="govuk-link" href="#managed-by-unallocated-not-clickable-no-photo">Managed by: Unallocated (not clickable), no photo</a></li>
              <li><a class="govuk-link" href="#person-header-collapsible-risk-flags">Collapsible risk flags (transactional)</a></li>
              <li><a class="govuk-link" href="#person-header-risks-hidden">Risk section hidden</a></li>
              <li><a class="govuk-link" href="#person-header-risk-href-base">Custom risk link base</a></li>
              <li><a class="govuk-link" href="#person-header-arns-risk-badges">ARNS risk badges from riskData</a></li>
              <li><a class="govuk-link" href="#person-header-standalone">Banner and risks on their own</a></li>
              <li><a class="govuk-link" href="#person-header-errors">Errors</a></li>
            </ul>
          </li>{% endif %}
          {% if showUserNavigation %}<li><a class="govuk-link" href="#user-navigation">User Navigation</a></li>{% endif %}
          {% if showSupervisionPackage %}<li><a class="govuk-link" href="#supervision-package">Supervision Package</a>
            <ul class="govuk-list govuk-list--bullet">
              <li><a class="govuk-link" href="#glossary">Glossary: phase codes and enums</a></li>
              <li><a class="govuk-link" href="#community">Community</a></li>
              <li><a class="govuk-link" href="#woman">Woman</a></li>
              <li><a class="govuk-link" href="#custodial">Custodial</a></li>
              <li><a class="govuk-link" href="#final-third-eligible-early-engagement">Final Third eligible (early engagement)</a></li>
              <li><a class="govuk-link" href="#final-third-eligible-without-start-date">Final Third eligible without start date</a></li>
              <li><a class="govuk-link" href="#final-third-ineligible-early-engagement">Final Third ineligible (early engagement)</a></li>
              <li><a class="govuk-link" href="#in-custody">In Custody</a></li>
              <li><a class="govuk-link" href="#recalled">Recalled</a></li>
              <li><a class="govuk-link" href="#in-breach">In Breach</a></li>
              <li><a class="govuk-link" href="#unlawfully-at-large">Unlawfully at Large</a></li>
              <li><a class="govuk-link" href="#tier-missing">Tier Missing</a></li>
              <li><a class="govuk-link" href="#tier-service-unavailable">Tier service unavailable</a></li>
              <li><a class="govuk-link" href="#spx-only-sentence-list">SPX-only sentence list (nothing renders)</a></li>
              <li><a class="govuk-link" href="#sent-not-a-recognised-phase-code">SENT is not a recognised phase code (nothing renders)</a></li>
              <li><a class="govuk-link" href="#standalone-order">Standalone order no sentence array (nothing renders)</a></li>
              <li><a class="govuk-link" href="#lifer-ipp">Lifer/IPP</a></li>
              <li><a class="govuk-link" href="#end-date-standard-supervision">End date (standard supervision)</a></li>
              <li><a class="govuk-link" href="#reset-date-standard-supervision">Reset Date (standard supervision)</a></li>
              <li><a class="govuk-link" href="#final-third-eligible-standard-supervision">Final Third eligible (standard supervision)</a></li>
              <li><a class="govuk-link" href="#final-third-ineligible-standard-supervision">Final Third ineligible (standard supervision)</a></li>
              <li><a class="govuk-link" href="#opd">OPD</a></li>
              <li><a class="govuk-link" href="#end-date-red-rated-iom">End date (red-rated IOM)</a></li>
              <li><a class="govuk-link" href="#reset-date-red-rated-iom">Reset Date (red-rated IOM)</a></li>
              <li><a class="govuk-link" href="#final-third-eligible-red-rated-iom">Final Third eligible (red-rated IOM)</a></li>
              <li><a class="govuk-link" href="#final-third-ineligible-red-rated-iom">Final Third ineligible (red-rated IOM)</a></li>
              <li><a class="govuk-link" href="#custodial-final-third-stage">Custodial Final third stage</a></li>
              <li><a class="govuk-link" href="#std-early-engagement-incomplete-flag-on">Standard supervision (early engagement incomplete, flag on)</a></li>
              <li><a class="govuk-link" href="#std-early-engagement-incomplete-flag-off">Standard supervision (early engagement incomplete, flag off)</a></li>
              <li><a class="govuk-link" href="#fthrd-early-engagement-incomplete-flag-on">Final third (early engagement incomplete, flag on)</a></li>
              <li><a class="govuk-link" href="#fthrd-early-engagement-incomplete-flag-off">Final third (early engagement incomplete, flag off)</a></li>
              <li><a class="govuk-link" href="#day-1">Day 1</a></li>
              <li><a class="govuk-link" href="#day-1-or-shortly-after">Day 1 or shortly after</a></li>
              <li><a class="govuk-link" href="#provisional">Provisional</a></li>
              <li><a class="govuk-link" href="#provisional-in-custody-no-phase">Provisional and in custody (no currentPhase)</a></li>
              <li><a class="govuk-link" href="#provisional-in-custody-sent">Provisional and in custody (currentPhase SENT)</a></li>
              <li><a class="govuk-link" href="#provisional-with-supervision-package">Provisional with a supervision package (currentPhase STD)</a></li>
              <li><a class="govuk-link" href="#prevent-concerns">Prevent Concerns</a></li>
              <li><a class="govuk-link" href="#prevent-concerns-final-third">Prevent Concerns (final third)</a></li>
              <li><a class="govuk-link" href="#error">Error</a></li>
              <li><a class="govuk-link" href="#final-third-progress-national-security-division-cases">Final third progress National Security Division cases</a>
                <ul class="govuk-list govuk-list--bullet">
                  <li><a class="govuk-link" href="#final-third-progress-spna">Final third progress still renders when phase code is SPNA (Does not apply)</a></li>
                  <li><a class="govuk-link" href="#spna-does-not-apply">SPNA for an Intensive Supervision Court case (nothing renders)</a></li>
                  <li><a class="govuk-link" href="#spna-nsd-not-final-third-eligible">SPNA for a National Security Division case, not final third eligible (nothing renders)</a></li>
                </ul>
              </li>
              <li><a class="govuk-link" href="#sentence-type-heading">Sentence type heading</a>
                <ul class="govuk-list govuk-list--bullet">
                  <li><a class="govuk-link" href="#custodial-sentence">Custodial sentence</a></li>
                  <li><a class="govuk-link" href="#community-sentence">Community sentence</a></li>
                  <li><a class="govuk-link" href="#life-sentence">Life sentence</a></li>
                  <li><a class="govuk-link" href="#imprisonment-for-public-protection">Imprisonment for Public Protection</a></li>
                  <li><a class="govuk-link" href="#extended-determinate-sentence">Extended determinate sentence</a></li>
                </ul>
              </li>
              <li><a class="govuk-link" href="#known-issues">Known issues</a>
                <ul class="govuk-list govuk-list--bullet">
                  <li><a class="govuk-link" href="#negative-max-appointments">Negative maximum appointments (early engagement)</a></li>
                  <li><a class="govuk-link" href="#negative-remaining-appointments">Negative "Remaining" appointments (early engagement progress bar)</a></li>
                </ul>
              </li>
            </ul>
          </li>{% endif %}
          {% if showSupervisionPackageSummary %}<li><a class="govuk-link" href="#supervision-package-summary">Supervision Package Summary</a>
            <ul class="govuk-list govuk-list--bullet">
              <li><a class="govuk-link" href="#early-engagement">Early engagement</a></li>
              <li><a class="govuk-link" href="#supervision-stage">Supervision stage</a></li>
              <li><a class="govuk-link" href="#supervision-stage-with-breach-warning">Supervision stage with breach warning</a></li>
              <li><a class="govuk-link" href="#supervision-stage-with-recall-warning">Supervision stage with recall warning</a></li>
              <li><a class="govuk-link" href="#supervision-stage-with-all-appointments-used">Supervision stage with all appointments used</a></li>
              <li><a class="govuk-link" href="#final-third">Final third</a></li>
            </ul>
          </li>{% endif %}
          {% if showWidget %}<li><a class="govuk-link" href="#widget">Widget</a></li>{% endif %}
          {% if showRiskFlagBadge %}<li><a class="govuk-link" href="#risk-flag-badge">Risk flag badge</a>
            <ul class="govuk-list govuk-list--bullet">
              <li><a class="govuk-link" href="#as-link">As link</a></li>
              <li><a class="govuk-link" href="#no-link">No link</a></li>
            </ul>
          </li>{% endif %}
        </ul>
      </nav>

      {% if showPopHeader %}
      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h1 class="govuk-heading-l" id="pop-header">PoP Header</h1>

      {{ popHeader({
        crn: "X123456",
        dob: "1990-01-15",
        age: previewAge,
        tierScore: "C",
        historyHref: "#"
      }) }}

      {% endif %}

      {% if showPersonHeader %}
      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h1 class="govuk-heading-l" id="person-header">Person Header</h1>
      <p class="govuk-body">Placeholder for the redesigned persistent person header (name, CRN, date of birth, tier, managed by). Pass <code>managedByName</code> (formatted with the <code>formatName</code> filter so the first letter of each name is uppercase) and an optional <code>managedByLocation</code>, or a pre-formatted <code>managedBy</code> string for values such as <code>Unallocated</code>. <code>riskBadges</code> is a layout slot for pre-rendered risk badge markup (e.g. from the ARNS component library's <code>predictorBadge</code>) rather than something this component renders itself. <code>photo</code> is only rendered when provided - there's no placeholder image when it's absent.</p>

      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedByName: "jack frost",
        managedByLocation: "Worksop Probation Office",
        managedByHref: "#",
        photo: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='120' viewBox='0 0 90 120'%3E%3Crect width='90' height='120' fill='%23b1b4b6'/%3E%3Ccircle cx='45' cy='45' r='22' fill='%23ffffff'/%3E%3Cpath d='M10 110c5-25 25-35 35-35s30 10 35 35' fill='%23ffffff'/%3E%3C/svg%3E",
        riskBadges: '<span class="govuk-tag govuk-tag--green">OGRS <strong>LOW 5.67%</strong></span> <span class="govuk-tag govuk-tag--orange">Risk of serious harm <strong>MEDIUM</strong></span>',
        personRiskFlags: {
          groups: [
            {
              severity: 'HIGH',
              badges: [
                {
                  id: 5,
                  text: 'Risk to public - High',
                  level: 'HIGH',
                  badgeClass: 'risk-badge--high'
                }
              ]
            },
            {
              severity: 'MEDIUM',
              badges: [
                {
                  id: 1,
                  text: 'Risk to staff - Medium',
                  level: 'MEDIUM',
                  badgeClass: 'risk-badge--medium'
                },
                {
                  id: 2,
                  text: 'Domestic abuse perpetrator',
                  level: 'MEDIUM',
                  badgeClass: 'risk-badge--medium'
                }
              ]
            },
            {
              severity: 'LOW',
              badges: [
                {
                  id: 3,
                  text: 'Risk to known adult - Low',
                  level: 'LOW',
                  badgeClass: 'risk-badge--low'
                },
                {
                  id: 8,
                  text: 'Sexual conviction',
                  level: 'LOW',
                  badgeClass: 'risk-badge--low'
                },
                {
                  id: 6,
                  text: 'County lines - victim',
                  level: 'LOW',
                  badgeClass: 'risk-badge--low'
                },
                {
                  id: 7,
                  text: 'Contact suspended',
                  level: 'LOW',
                  badgeClass: 'risk-badge--low'
                }
              ]
            }
          ],
          remainingCount: 1
        },
        personStatusTag: "In custody"
      }) }}

      <h2 class="govuk-heading-m" id="managed-by-unallocated-not-clickable-no-photo">Managed by: Unallocated (not clickable), no photo</h2>
      <p class="govuk-body">When there's no responsible officer, or the managed by data failed to load, <code>managedByHref</code> is omitted and the field renders as plain text instead of a link. This variant also omits <code>photo</code>, to show the layout when no image is available - the header collapses to full-width text with no gap or placeholder left behind.</p>
      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedBy: "Unallocated"
      }) }}

      <h2 class="govuk-heading-m" id="person-header-provisional-tier">Provisional tier</h2>
      <p class="govuk-body">When the tier calculation is provisional (<code>provisional: true</code>, supplied by the tier API calculation), the tier link reads e.g. "Tier: G (provisional)".</p>
      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "G",
        historyHref: "#",
        managedByName: "jack frost",
        managedByLocation: "Worksop Probation Office",
        managedByHref: "#",
        provisional: true
      }) }}

      <h2 class="govuk-heading-m" id="person-header-collapsible-risk-flags">Collapsible risk flags (transactional)</h2>
      <p class="govuk-body">For transactional journeys (e.g. arrange an appointment, add a contact), pass <code>collapsibleRiskFlags: true</code> to add a "Hide active NDelius risk flags" / "Show active NDelius risk flags" link below the NDelius risk flags. Flags are hidden by default and the state is not persisted. The link needs the component JS (<code>initAll</code> from <code>dist/js/all.js</code>); without JS it stays hidden and the flags are always shown. The risk badges row (<code>riskBadges</code>) is unaffected.</p>
      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedByName: "jack frost",
        managedByLocation: "Worksop Probation Office",
        managedByHref: "#",
        riskBadges: '<span class="govuk-tag govuk-tag--orange">Risk of serious harm <strong>MEDIUM</strong></span>',
        collapsibleRiskFlags: true,
        personRiskFlags: {
          groups: [
            {
              severity: 'HIGH',
              badges: [
                { id: 1, text: 'Risk to staff - High', level: 'HIGH', badgeClass: 'risk-badge--high' },
                { id: 2, text: 'Risk to probation staff', level: 'HIGH', badgeClass: 'risk-badge--high' }
              ]
            },
            {
              severity: 'MEDIUM',
              badges: [
                { id: 3, text: 'Victim contact', level: 'MEDIUM', badgeClass: 'risk-badge--medium' }
              ]
            }
          ],
          remainingCount: 3
        }
      }) }}

      <h2 class="govuk-heading-m" id="person-header-risks-hidden">Risk section hidden</h2>
      <p class="govuk-body">Pass <code>showRisks: false</code> to render only the blue section, even when <code>riskBadges</code> and <code>personRiskFlags</code> are supplied. The grey risk section is shown by default.</p>
      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedByName: "jack frost",
        managedByLocation: "Worksop Probation Office",
        managedByHref: "#",
        riskBadges: '<span class="govuk-tag govuk-tag--orange">Risk of serious harm <strong>MEDIUM</strong></span>',
        personRiskFlags: {
          groups: [
            {
              severity: 'HIGH',
              badges: [
                { id: 1, text: 'Risk to staff - High', level: 'HIGH', badgeClass: 'risk-badge--high' }
              ]
            }
          ],
          remainingCount: 0
        },
        showRisks: false
      }) }}

      <h2 class="govuk-heading-m" id="person-header-risk-href-base">Custom risk link base</h2>
      <p class="govuk-body">Risk flag links default to <code>/case/{crn}/risk</code>. Pass <code>riskHrefBase</code> to point them elsewhere, e.g. at MPoP from another service. Each flag links to <code>{riskHrefBase}/flag/{id}</code> and "+N active risk flags" links to <code>riskHrefBase</code>.</p>
      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedBy: "Unallocated",
        riskHrefBase: "https://manage-people-on-probation.example.com/case/D004851/risk",
        personRiskFlags: {
          groups: [
            {
              severity: 'HIGH',
              badges: [
                { id: 1, text: 'Risk to staff - High', level: 'HIGH', badgeClass: 'risk-badge--high' }
              ]
            }
          ],
          remainingCount: 2
        }
      }) }}

      <h2 class="govuk-heading-m" id="person-header-arns-risk-badges">ARNS risk badges from riskData</h2>
      <p class="govuk-body">Pass <code>riskData</code> (from <code>ArnsComponents.getRiskData</code>) and <code>roshLevel</code> instead of <code>riskBadges</code> to render the ROSH, combined serious reoffending predictor and RSR badges with the ARNS <code>predictorBadge</code> macro. This needs the ARNS lib on the Nunjucks path. With <code>useNDeliusRosh: true</code> the badge is labelled "Risk of serious harm" and uses the NDelius level.</p>
      {% set arnsRiskData = {
        assessments: [
          {
            outputVersion: '2',
            completedDate: '09 June 2026',
            combinedSeriousReoffendingPredictor: {
              name: 'Combined serious reoffending predictor',
              band: 'MEDIUM',
              staticOrDynamic: 'Dynamic',
              score: 3.45,
              completedDate: '09 June 2026'
            },
            rsr: { name: 'RSR', band: 'LOW', score: 0.77, staticOrDynamic: 'Static' }
          }
        ],
        httpStatus: 200
      } %}
      <h3 class="govuk-heading-s">NDelius ROSH level</h3>
      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedBy: "Unallocated",
        riskData: arnsRiskData,
        roshLevel: "HIGH",
        useNDeliusRosh: true
      }) }}
      <h3 class="govuk-heading-s govuk-!-margin-top-6">ARNS ROSH level</h3>
      {{ personHeader({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedBy: "Unallocated",
        riskData: arnsRiskData,
        roshLevel: "VERY_HIGH"
      }) }}

      <h2 class="govuk-heading-m" id="person-header-standalone">Banner and risks on their own</h2>
      <p class="govuk-body"><code>personHeader</code> composes <code>personHeaderBanner</code> (blue section) and <code>personHeaderRisks</code> (grey section). Each can be imported and used on its own.</p>
      <h3 class="govuk-heading-s"><code>personHeaderBanner</code></h3>
      {{ personHeaderBanner({
        name: "Andrew Langley",
        crn: "D004851",
        dob: "1995-11-18",
        tier: "B4",
        historyHref: "#",
        managedByName: "jack frost",
        managedByLocation: "Worksop Probation Office",
        managedByHref: "#"
      }) }}
      <h3 class="govuk-heading-s govuk-!-margin-top-6"><code>personHeaderRisks</code></h3>
      {{ personHeaderRisks({
        crn: "D004851",
        riskBadges: '<span class="govuk-tag govuk-tag--orange">Risk of serious harm <strong>MEDIUM</strong></span>',
        personRiskFlags: {
          headerBadges: [
            { id: 1, text: 'Risk to staff - High', level: 'HIGH', badgeClass: 'risk-badge--high' }
          ],
          remainingCount: 0
        }
      }) }}

      <h2 class="govuk-heading-m" id="person-header-errors">Errors</h2>
      <p class="govuk-body"><code>personHeaderErrors</code> shows what couldn't be loaded, above the header. One message is shown as text, several as a list.</p>
      {{ personHeaderErrors({ photoUnavailable: true }) }}
      {{ personHeaderErrors({
        statusUnavailable: true,
        photoUnavailable: true,
        throughcareUnavailable: 'some',
        arnsUnavailable: true
      }) }}

      {% endif %}

      {% if showUserNavigation %}
      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h1 class="govuk-heading-l" id="user-navigation">User Navigation</h1>
       <h3 class="govuk-heading-s">Count is zero</h3>
      {{ userNavigation({
        user: { userId: '123', username: 'testuser' },
        userAlertsCount: null
      }) }}
      <h3 class="govuk-heading-s govuk-!-margin-top-4">Count is less than 100</h3>
      {{ userNavigation({
        user: { userId: '123', username: 'testuser' },
        userAlertsCount: '10'
      }) }}
        <h3 class="govuk-heading-s govuk-!-margin-top-4">Count is higher than 99</h3>
      {{ userNavigation({
        user: { userId: '123', username: 'testuser' },
        userAlertsCount: '100'
      }) }}
      {% endif %}
      {% if showSupervisionPackage %}
      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h1 class="govuk-heading-l" id="supervision-package">Supervision Package</h1>

      <h2 class="govuk-heading-m" id="glossary">Glossary: phase codes and enums</h2>
      <p class="govuk-body">Reference for the coded values used throughout <code>currentPhase.phase.code</code> and related fields in the scenarios below. Descriptions are taken from the supervision-packages-api reference data, not just this library's own logic.</p>

      <h3 class="govuk-heading-s">Phase codes (<code>currentPhase.phase.code</code>)</h3>
      <table class="govuk-table">
        <thead class="govuk-table__head">
          <tr class="govuk-table__row">
            <th scope="col" class="govuk-table__header">Code</th>
            <th scope="col" class="govuk-table__header">Backend description</th>
            <th scope="col" class="govuk-table__header">Meaning in this component</th>
          </tr>
        </thead>
        <tbody class="govuk-table__body">
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>INIT</code></td>
            <td class="govuk-table__cell">Early engagement</td>
            <td class="govuk-table__cell">Shows the <a class="govuk-link" href="#community">early engagement</a> section of the supervision package - the box that shows weeks/appointments progress for this stage.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>STD</code></td>
            <td class="govuk-table__cell">Standard supervision / Licence supervision</td>
            <td class="govuk-table__cell">Shows the <a class="govuk-link" href="#end-date-standard-supervision">standard supervision</a> section of the supervision package - end date/reset date and appointments progress.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>FTHRD</code></td>
            <td class="govuk-table__cell">Final third</td>
            <td class="govuk-table__cell">Shows the <a class="govuk-link" href="#custodial-final-third-stage">final third</a> section of the supervision package, and hides the "arrange appointment" button.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>IOM</code></td>
            <td class="govuk-table__cell">Integrated Offender Management</td>
            <td class="govuk-table__cell">Makes this section of the supervision package visible, but the red-rated IOM display itself (<a class="govuk-link" href="#end-date-red-rated-iom">example</a>) only appears when a separate flag, <code>context.integratedOffenderManagementRedRated</code>, is also set to true.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>OPD</code></td>
            <td class="govuk-table__cell">In OPD treatment</td>
            <td class="govuk-table__cell">Makes this section of the supervision package visible, but the <a class="govuk-link" href="#opd">OPD display</a> itself only appears when a separate flag, <code>context.offenderPersonalDisorderPathway</code>, is also set to true.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>SPNS</code></td>
            <td class="govuk-table__cell">Not started</td>
            <td class="govuk-table__cell">"In flight" - a phase has been calculated but supervision hasn't started yet. Shows the <a class="govuk-link" href="#day-1-or-shortly-after">in-flight</a> version of the supervision package, and hides the action buttons/next appointment.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>SPNK</code></td>
            <td class="govuk-table__cell">Not yet known</td>
            <td class="govuk-table__cell">Used alongside <code>provisional: true</code> (see <a class="govuk-link" href="#provisional">Provisional</a>) - the tier/phase calculation hasn't completed yet, so action buttons/appointments are suppressed.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>SPNA</code></td>
            <td class="govuk-table__cell">Does not apply</td>
            <td class="govuk-table__cell">The person is not eligible for the standard supervision package - it doesn't render (<code>isSupervisionPackage</code> is false). <strong>Exception:</strong> if <code>context.nationalSecurityDivision</code> is true and <code>context.finalThirdEligibility.eligible</code>, a sentence's <code>type.isCustodial</code>, and <code>custody.finalThirdDate</code> are all set, the separate Final Third Progress component still renders instead (<a class="govuk-link" href="#final-third-progress-spna">example</a>).</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>SENT</code></td>
            <td class="govuk-table__cell">In custody</td>
            <td class="govuk-table__cell">A real backend value, but <strong>not one of the codes this component checks for</strong> - by design, only <code>INIT</code>/<code>STD</code>/<code>FTHRD</code>/<code>IOM</code>/<code>OPD</code>/<code>SPNS</code>/<code>SPNK</code> are recognised, so <code>SENT</code> renders nothing (see <a class="govuk-link" href="#sent-not-a-recognised-phase-code">example</a>) - <strong>unless</strong> <code>provisional: true</code> is also set, in which case the panel still renders (see <a class="govuk-link" href="#provisional-in-custody-sent">example</a>). Whether someone is in custody/at large is shown separately, via a tag driven by the <strong>primary sentence's</strong> <code>custody</code> fields (see <a class="govuk-link" href="#in-custody">In Custody</a>) - it does not depend on <code>currentPhase.phase.code</code>, and non-primary sentences are not examined.</td>
          </tr>
        </tbody>
      </table>

      <h3 class="govuk-heading-s">Status/tag enums</h3>
      <table class="govuk-table">
        <thead class="govuk-table__head">
          <tr class="govuk-table__row">
            <th scope="col" class="govuk-table__header">Tag text</th>
            <th scope="col" class="govuk-table__header">Colour</th>
            <th scope="col" class="govuk-table__header">Triggered by</th>
          </tr>
        </thead>
        <tbody class="govuk-table__body">
          <tr class="govuk-table__row">
            <td class="govuk-table__cell">No appointments remaining</td>
            <td class="govuk-table__cell"><code>govuk-tag--red</code></td>
            <td class="govuk-table__cell"><code>allowance &gt; 0</code> and <code>currentYear.appointments.completed &gt;= allowance</code> (and not OPD)</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell">Unlawfully at large</td>
            <td class="govuk-table__cell"><code>govuk-tag--yellow</code></td>
            <td class="govuk-table__cell">the <strong>primary sentence's</strong> (<code>isPrimarySentence: true</code>) <code>custody.location.code</code> is <code>UATLRG</code> - non-primary sentences are ignored</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell">In custody / on remand (title-cased)</td>
            <td class="govuk-table__cell"><code>govuk-tag--yellow</code></td>
            <td class="govuk-table__cell">the <strong>primary sentence's</strong> (<code>isPrimarySentence: true</code>) <code>custody.status</code> indicates custody (takes priority over "In breach") - non-primary sentences are ignored</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell">In breach</td>
            <td class="govuk-table__cell"><code>govuk-tag--yellow</code></td>
            <td class="govuk-table__cell">a sentence has <code>inBreach: true</code></td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell">Offender personality disorder</td>
            <td class="govuk-table__cell"><code>govuk-tag--purple</code></td>
            <td class="govuk-table__cell"><code>context.offenderPersonalDisorderPathway: true</code></td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell">IOM (Integrated Offender Management): Red</td>
            <td class="govuk-table__cell"><code>govuk-tag--red</code></td>
            <td class="govuk-table__cell"><code>context.integratedOffenderManagementRedRated: true</code></td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell">Provisional</td>
            <td class="govuk-table__cell"><code>orange</code></td>
            <td class="govuk-table__cell"><code>params.provisional: true</code> (supplied by the tier API calculation)</td>
          </tr>
        </tbody>
      </table>

      <h3 class="govuk-heading-s">Other flags/fields</h3>
      <table class="govuk-table">
        <thead class="govuk-table__head">
          <tr class="govuk-table__row">
            <th scope="col" class="govuk-table__header">Field</th>
            <th scope="col" class="govuk-table__header">Meaning</th>
          </tr>
        </thead>
        <tbody class="govuk-table__body">
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>sentences[].type.isCustodial</code> / <code>isSuspendedSentence</code></td>
            <td class="govuk-table__cell">Booleans on a sentence's type. Note: the swagger-ui page for this API can render these without the <code>is</code> prefix (a Springdoc/Kotlin boolean-getter quirk) - the real JSON payload always includes it.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>currentYear.isFirstYear</code></td>
            <td class="govuk-table__cell">A boolean on <code>currentYear</code> (not on a sentence) indicating whether this is the person's first year on this supervision package.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>sentences[].custody.status</code> / <code>.location</code></td>
            <td class="govuk-table__cell"><code>status</code> is always present when <code>custody</code> is present (required by the API); <code>location</code> is optional. <code>UATLRG</code> is the location code used for "unlawfully at large".</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>sentences[].inBreach</code> and <code>custody</code></td>
            <td class="govuk-table__cell">Independent fields - a sentence can be in breach and in custody at the same time.</td>
          </tr>
          <tr class="govuk-table__row">
            <td class="govuk-table__cell"><code>tierScore</code></td>
            <td class="govuk-table__cell">A single-letter probation tier (A-G in practice). Discretionary appointment eligibility only applies for tiers <code>C</code>, <code>D</code>, <code>E</code>, <code>F</code> or <code>G</code> combined with <code>gender: 'Female'</code> and not IOM red-rated.</td>
          </tr>
        </tbody>
      </table>

      <div class="govuk-form-group">
        <fieldset class="govuk-fieldset">
          <legend class="govuk-fieldset__legend govuk-fieldset__legend--m">
            <h2 class="govuk-fieldset__heading">Select a stage</h2>
          </legend>
          <div class="govuk-radios" data-module="govuk-radios">
            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-early-engagement" name="stage" type="radio" value="early-engagement" data-aria-controls="stage-early-engagement-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-early-engagement">Early engagement stage</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-supervision" name="stage" type="radio" value="supervision" data-aria-controls="stage-supervision-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-supervision">Supervision stage</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-opd" name="stage" type="radio" value="opd" data-aria-controls="stage-opd-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-opd">OPD</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-red-rated-iom" name="stage" type="radio" value="red-rated-iom" data-aria-controls="stage-red-rated-iom-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-red-rated-iom">Red rated IOM</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-custodial-final-third" name="stage" type="radio" value="custodial-final-third" data-aria-controls="stage-custodial-final-third-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-custodial-final-third">Custodial Final third stage</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-in-flight" name="stage" type="radio" value="in-flight" data-aria-controls="stage-in-flight-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-in-flight">In Flight</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-prevent-concerns" name="stage" type="radio" value="prevent-concerns" data-aria-controls="stage-prevent-concerns-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-prevent-concerns">Prevent Concerns</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-provisional" name="stage" type="radio" value="provisional" data-aria-controls="stage-provisional-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-provisional">Provisional</label>
            </div>

            <div class="govuk-radios__item">
              <input class="govuk-radios__input" id="stage-error" name="stage" type="radio" value="error" data-aria-controls="stage-error-conditional">
              <label class="govuk-label govuk-radios__label" for="stage-error">Error (500)</label>
            </div>
          </div>
        </fieldset>
      </div>

      <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-early-engagement-conditional">

      <h3 class="govuk-heading-s" id="community">Community</h3>
      <p class="govuk-body">Triggered by <code>currentPhase.phase.code</code> of "INIT" (still in early engagement) and a non-custodial sentence, <code>context.sentences[].type.isCustodial: false</code>:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": <mark style="background:#ffdd00;">"INIT"</mark>,
      "description": "Early Engagement"
    },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 0
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 0
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": <mark style="background:#ffdd00;">false</mark> },
        "inBreach": false,
        "endDate": "2028-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true, type: { isCustodial: false }, inBreach: false, endDate: '2028-08-30' }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 0 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 0 } }
      }) }}

      <h3 class="govuk-heading-s" id="woman">Woman</h3>
      <p class="govuk-body">Triggered by <code>context.gender: "Female"</code> plus <code>integratedOffenderManagementRedRated: false</code>, and a <code>tierScore</code> macro param of "C"-"G", which together show the "discretionary appointments" text for women:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 0
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 0
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": <mark style="background:#ffdd00;">"Female"</mark>,
    "integratedOffenderManagementRedRated": <mark style="background:#ffdd00;">false</mark>,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": false },
        "inBreach": false,
        "endDate": "2028-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        tierScore: 'D',
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Female',
          integratedOffenderManagementRedRated: false,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true, type: { isCustodial: false }, inBreach: false, endDate: '2028-08-30' }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 0 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 0 } }
      }) }}

      <h3 class="govuk-heading-s" id="custodial">Custodial</h3>
      <p class="govuk-body">Triggered by <code>context.sentences[].type.isCustodial: true</code> with <code>custody.status.code: "B"</code> (Released - On Licence), during early engagement:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 1
    }
  },
  "createdAt": "2026-09-12T11:37:12+01:00",
  "updatedAt": "2026-09-12T11:37:12+01:00",
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": <mark style="background:#ffdd00;">true</mark> },
        "custody": {
          "status": {
            "code": <mark style="background:#ffdd00;">"B"</mark>,
            "description": "Released - On Licence"
          },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        createdAt: '2026-09-12T11:37:12+01:00',
        updatedAt: '2026-09-12T11:37:12+01:00',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 1 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 1 } }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-eligible-early-engagement">Final Third eligible (early engagement)</h3>
      <p class="govuk-body">Triggered by <code>context.finalThirdEligibility.eligible: true</code> on a custodial sentence with <code>custody.finalThirdDate</code> set, while still in early engagement:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 1
    }
  },
  "createdAt": "2026-09-12T11:37:12+01:00",
  "updatedAt": "2026-09-12T11:37:12+01:00",
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": <mark style="background:#ffdd00;">true</mark> },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": <mark style="background:#ffdd00;">true</mark> },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": <mark style="background:#ffdd00;">"2026-08-06"</mark>
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        createdAt: "2026-09-12T11:37:12+01:00",
        updatedAt: "2026-09-12T11:37:12+01:00",
        tierScore: 'C',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: true },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 1 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 1 } }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-eligible-without-start-date">Final Third eligible without start date</h3>
      <p class="govuk-body">Triggered by <code>context.finalThirdEligibility.eligible: true</code> on a custodial sentence with <code>custody.finalThirdDate</code> not set, while still in early engagement:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 1
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": <mark style="background:#ffdd00;">true</mark> },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": <mark style="background:#ffdd00;">true</mark> },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" }
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: true },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' } },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 1 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 1 } }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-ineligible-early-engagement">Final Third ineligible (early engagement)</h3>
      <p class="govuk-body">Triggered by <code>context.finalThirdEligibility.eligible: false</code> despite still being on a custodial licence, during early engagement:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 1
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": <mark style="background:#ffdd00;">false</mark> },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 1 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 1 } }
      }) }}

      <h3 class="govuk-heading-s" id="in-custody">In Custody</h3>
      <p class="govuk-body">Triggered by <code>custody.status.code: "R"</code> (In Custody), which shows an in-custody tag and warning text. In real data, being in custody drives the backend's own <code>currentPhase.phase.code: "SENT"</code> (see the <a class="govuk-link" href="#sent-not-a-recognised-phase-code">SENT example</a>), which this component doesn't recognise unless <code>provisional: true</code> is also set (see <a class="govuk-link" href="#provisional-in-custody-sent">example</a>) - so realistically <code>currentPhase</code> is entirely absent here, and the early engagement/progress-bar panel on the right does not render:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": {
            "code": <mark style="background:#ffdd00;">"R"</mark>,
            "description": <mark style="background:#ffdd00;">"In Custody"</mark>
          },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        historyHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'R', description: 'In Custody' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        }
      }) }}


      <h3 class="govuk-heading-s" id="recalled">Recalled</h3>
      <p class="govuk-body">Triggered by <code>custody.status.code: "C"</code> (Recalled), which shows an in-custody/recalled tag and warning text. Same as above - a recall period also counts as being in custody in the backend, so realistically <code>currentPhase</code> is absent here too, and the early engagement/progress-bar panel does not render. In real in-flight recall cases the tier is also frequently <code>MISSING</code> (not yet recalculated) - when that's combined with a missing <code>currentPhase</code> and an <code>oasysReviewHref</code>, the component additionally prompts to complete an OASys review:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "inFlight": true,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": {
            "code": <mark style="background:#ffdd00;">"C"</mark>,
            "description": <mark style="background:#ffdd00;">"Recalled"</mark>
          },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'MISSING',
        historyHref: '#',
        oasysReviewHref: '#',
        openInNewTab: true,
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          inFlight: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'C', description: 'Recalled' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        }
      }) }}

      <h3 class="govuk-heading-s" id="in-breach">In Breach</h3>
      <p class="govuk-body">Triggered by <code>inBreach: true</code> (In Breach), which overrides the normal early engagement text with an In breach tag:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 1
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "location": { "code": "COMMUN", "description": "In the Community" }
        },
        "inBreach": true,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        createdAt: '2026-09-12T11:37:12+01:00',
        updatedAt: '2026-09-12T11:37:12+01:00',
        tierScore: 'C',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, location: { code: 'COMMUN', description: 'In the Community' } },
            inBreach: true,
            endDate: '2027-02-18'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 1 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 1 } }
      }) }}

      <h3 class="govuk-heading-s" id="unlawfully-at-large">Unlawfully at Large</h3>
      <p class="govuk-body">Triggered by <code>custody.location.code == 'UATLRG'</code> (Unlawfully at Large), which overrides the normal early engagement text with an Unlawfully at Large tag:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-09-28"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 0,
      "completed": 1
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "location": { "code": "UATLRG", "description": "Unlawfully at Large" }
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        createdAt: '2026-09-12T11:37:12+01:00',
        updatedAt: '2026-09-12T11:37:12+01:00',
        tierScore: 'C',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-09-28' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            inBreach: false,
            endDate: '2027-02-18',
            custody: {
              status: { code: 'B', description: 'Released - On Licence' },
              location: { code: 'UATLRG', description: 'Unlawfully at Large' }
            }
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 1 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 0, completed: 1 } }
      }) }}

      <h3 class="govuk-heading-s" id="tier-missing">Tier Missing</h3>
      <p class="govuk-body">Triggered by <code>"Tier": "Missing"</code></p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "tag": { "text": "Missing", "color": "red" },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tag: { text: 'Missing', color: 'red' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            inBreach: false,
            endDate: '2027-02-18',
            custody: {
              status: { code: 'B', description: 'Released - On Licence' },
              finalThirdDate: '2026-08-06'
            }
          }]
        }
      }) }}

      <h3 class="govuk-heading-s" id="tier-service-unavailable">Tier service unavailable</h3>
      <p class="govuk-body">Triggered by <code>response from the tier API error</code></p>
  <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "tag": { "text": "Unavailable", "color": "grey" },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tag: { text: 'Unavailable', color: 'grey' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            inBreach: false,
            endDate: '2027-02-18',
            custody: {
              status: { code: 'B', description: 'Released - On Licence' },
              finalThirdDate: '2026-08-06'
            }
          }]
        }
      }) }}

      <h3 class="govuk-heading-s" id="spx-only-sentence-list">SPX-only sentence list (nothing renders)</h3>
      <p class="govuk-body">A sentence's <code>supervisionPackage.code</code> is <code>"SPX"</code> when the supervision package "does not apply" to that sentence - this is genuinely assigned by the API to any active sentence that isn't the primary one, when someone has multiple concurrent sentences. If <strong>every</strong> sentence for a person has this code and none of them is currently active (for example, they've all ended/been terminated), the component correctly renders nothing at all - it does not fall back to showing an "early engagement" or "not yet started" message, which would be misleading since there's no sentence the package could ever apply to:</p>
      <p class="govuk-body"><strong>Note:</strong> this exact combination (SPX + a terminated sentence still appearing in <code>context.sentences</code>) hasn't yet been confirmed against real/live API data - sentences that have fully ended may be filtered out by the API before reaching the frontend. Documented here as a type-contract edge case; remove if it's confirmed not to occur in practice.</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "sentences": [
      {
        "supervisionPackage": { "code": <mark style="background:#ffdd00;">"SPX"</mark> },
        "custody": {
          "status": { "code": <mark style="background:#ffdd00;">"T"</mark>, "description": "Terminated" }
        }
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          sentences: [{
            supervisionPackage: { code: 'SPX' },
            custody: { status: { code: 'T', description: 'Terminated' } }
          }]
        }
      }) }}
      <p class="govuk-body"><em>(Nothing is shown above - this is the expected, correct output for this data.)</em></p>

      <h3 class="govuk-heading-s" id="standalone-order">standalone order no sentence array (nothing renders)</h3>
      <p class="govuk-body">An empty <code>sentences</code> array (<code>[]</code>) usually indicates a standalone order; in those cases, the Supervision package component should not be displayed.</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "sentences": []
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          sentences: []
        }
      }) }}
      <p class="govuk-body"><em>(Nothing is shown above - this is the expected, correct output for this data.)</em></p>


      <h3 class="govuk-heading-s" id="sent-not-a-recognised-phase-code">SENT is not a recognised phase code (nothing renders)</h3>
      <p class="govuk-body">The backend has its own internal "In custody" phase, sent to this component as <code>currentPhase.phase.code: "SENT"</code>. This component only recognises a specific list of codes (<code>INIT</code>/<code>STD</code>/<code>FTHRD</code>/<code>IOM</code>/<code>OPD</code>/<code>SPNS</code>/<code>SPNK</code>) - <code>SENT</code> is not one of them, so by design nothing renders, even with an otherwise valid, in-custody sentence. <strong>Exception:</strong> if <code>provisional: true</code> is also set, the panel renders anyway (see <a class="govuk-link" href="#provisional-in-custody-sent">example</a>):</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": { "phase": { "code": <mark style="background:#ffdd00;">"SENT"</mark>, "description": "In custody" } },
  "context": {
    "name": { "forename": "Gracie" },
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": { "status": { "code": "R", "description": "In Custody" } }
      }
    ]
  },
  "earlyEngagement": { "endDate": "2026-09-28", "weeks": 12, "completed": 0 },
  "currentYear": { "appointments": { "allowance": 46, "scheduled": 0, "completed": 0 } }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        historyHref: '#',
        currentPhase: { phase: { code: 'SENT', description: 'In custody' } },
        context: {
          name: { forename: 'Gracie' },
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'R', description: 'In Custody' } }
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 12, completed: 0 },
        currentYear: { appointments: { allowance: 46, scheduled: 0, completed: 0 } }
      }) }}
      <p class="govuk-body"><em>(Nothing is shown above - this is the expected, correct output for this data. Whether someone is in custody is shown separately via the tag in the <a class="govuk-link" href="#in-custody">In Custody</a> example above, driven purely by <code>context.sentences[].custody</code> fields regardless of whether <code>currentPhase</code> is present at all - not by <code>currentPhase.phase.code</code> itself.)</em></p>

      </div>

      <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-supervision-conditional">

      <h3 class="govuk-heading-s" id="lifer-ipp">Lifer/IPP</h3>
      <p class="govuk-body">Triggered by <code>context.liferCategory.code: "LF01"</code>, which removes the end/reset date and shows "There is no supervision end date" instead:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "STD", "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "liferCategory": {
      <mark style="background:#ffdd00;">"code": "LF01"</mark>,
      "description": "Imprisonment for Public Protection"
    },
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-31"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          liferCategory: { code: 'LF01', description: 'Imprisonment for Public Protection' },
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-31'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="end-date-standard-supervision">End date (standard supervision)</h3>
      <p class="govuk-body">Triggered when the sentence <code>endDate</code> ("2027-08-30") falls before <code>currentYear.endDate</code> ("2027-08-31"), so the sentence ends first and the package shows an "ends on" date:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "STD", "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": <mark style="background:#ffdd00;">"2027-08-31"</mark>,
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": <mark style="background:#ffdd00;">"2027-08-30"</mark>
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="reset-date-standard-supervision">Reset Date (standard supervision)</h3>
      <p class="govuk-body">Triggered when the sentence <code>endDate</code> ("2028-08-30") falls after <code>currentYear.endDate</code> ("2027-08-31"), so the sentence year resets first and the package shows a "resets on" date:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "STD", "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": <mark style="background:#ffdd00;">"2027-08-31"</mark>,
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": <mark style="background:#ffdd00;">"2028-08-30"</mark>
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2028-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-eligible-standard-supervision">Final Third eligible (standard supervision)</h3>
      <p class="govuk-body">Triggered by <code>context.finalThirdEligibility.eligible: true</code> on a custodial sentence with <code>custody.finalThirdDate</code> set, during standard supervision (<code>currentPhase.phase.code: "STD"</code>):</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": "STD",
      "description": "Standard Supervision"
    },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": <mark style="background:#ffdd00;">true</mark> },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": <mark style="background:#ffdd00;">true</mark> },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": <mark style="background:#ffdd00;">"2026-08-06"</mark>
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: true },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-ineligible-standard-supervision">Final Third ineligible (standard supervision)</h3>
      <p class="govuk-body">Triggered by <code>context.finalThirdEligibility.eligible: false</code> despite being on a custodial licence, during standard supervision:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "STD", "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": <mark style="background:#ffdd00;">"Female"</mark>,
    "integratedOffenderManagementRedRated": <mark style="background:#ffdd00;">false</mark>,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      <p class="govuk-body">Triggered by <code>context.gender: "Female"</code> plus <code>integratedOffenderManagementRedRated: false</code> and a <code>tierScore</code> macro param of "C"-"G", shown here as <mark style="background:#ffdd00;">tierScore: "D"</mark> (any of C-G).</p>
      {{ supervisionPackage({
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        tierScore: 'D',
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Female',
          integratedOffenderManagementRedRated: false,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      </div>

      <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-opd-conditional">

      <h3 class="govuk-heading-s" id="opd">OPD</h3>
      <p class="govuk-body">Triggered by <code>context.offenderPersonalDisorderPathway: true</code>, which shows OPD treatment text instead of the normal stage text:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "STD", "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "offenderPersonalDisorderPathway": <mark style="background:#ffdd00;">true</mark>,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": false },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          offenderPersonalDisorderPathway: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true, type: { isCustodial: false }, inBreach: false, endDate: '2027-08-30' }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      </div>

      <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-red-rated-iom-conditional">

      <h3 class="govuk-heading-s" id="end-date-red-rated-iom">End date (red-rated IOM)</h3>
      <p class="govuk-body">Triggered by <code>context.integratedOffenderManagementRedRated: true</code> with <code>currentPhase.phase.code: "IOM"</code>, and a sentence <code>endDate</code> ("2027-08-30") before <code>currentYear.endDate</code> ("2027-08-31") so it shows an "ends on" date:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": <mark style="background:#ffdd00;">"IOM"</mark>,
      "description": "Red Rated IOM"
    },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": <mark style="background:#ffdd00;">"2027-08-31"</mark>,
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "integratedOffenderManagementRedRated": <mark style="background:#ffdd00;">true</mark>,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": <mark style="background:#ffdd00;">"2027-08-30"</mark>
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'IOM', description: 'Red Rated IOM' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          integratedOffenderManagementRedRated: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="reset-date-red-rated-iom">Reset Date (red-rated IOM)</h3>
      <p class="govuk-body">Triggered by a sentence <code>endDate</code> ("2028-08-30") after <code>currentYear.endDate</code> ("2027-08-31") while red-rated IOM, so the sentence year resets first and shows a "resets on" date:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "IOM", "description": "Red Rated IOM" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": <mark style="background:#ffdd00;">"2027-08-31"</mark>,
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "integratedOffenderManagementRedRated": true,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": <mark style="background:#ffdd00;">"2028-08-30"</mark>
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'IOM', description: 'Red Rated IOM' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          integratedOffenderManagementRedRated: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2028-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-eligible-red-rated-iom">Final Third eligible (red-rated IOM)</h3>
      <p class="govuk-body">Triggered by <code>context.integratedOffenderManagementRedRated: true</code> plus <code>context.finalThirdEligibility.eligible: true</code> on a custodial sentence with <code>custody.finalThirdDate</code> set, while red-rated IOM:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "IOM", "description": "Red Rated IOM" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "integratedOffenderManagementRedRated": <mark style="background:#ffdd00;">true</mark>,
    "finalThirdEligibility": { "eligible": <mark style="background:#ffdd00;">true</mark> },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": <mark style="background:#ffdd00;">true</mark> },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": <mark style="background:#ffdd00;">"2026-08-06"</mark>
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'IOM', description: 'Red Rated IOM' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          integratedOffenderManagementRedRated: true,
          finalThirdEligibility: { eligible: true },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-ineligible-red-rated-iom">Final Third ineligible (red-rated IOM)</h3>
      <p class="govuk-body">Triggered by <code>context.finalThirdEligibility.eligible: false</code> despite being on a custodial licence, while red-rated IOM:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "IOM", "description": "Red Rated IOM" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "integratedOffenderManagementRedRated": true,
    "finalThirdEligibility": { "eligible": <mark style="background:#ffdd00;">false</mark> },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'IOM', description: 'Red Rated IOM' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          integratedOffenderManagementRedRated: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      </div>

      <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-custodial-final-third-conditional">

      <h3 class="govuk-heading-s" id="custodial-final-third-stage">Custodial Final third stage</h3>
      <p class="govuk-body">Triggered by <code>currentPhase.phase.code: "FTHRD"</code> on a custodial sentence that is eligible for the final third (not a National Security Division case, so it uses the normal supervision package view rather than the final third progress table):</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": <mark style="background:#ffdd00;">"FTHRD"</mark>,
      "description": "Final Third"
    },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": true },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": <mark style="background:#ffdd00;">true</mark> },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'FTHRD', description: 'Final Third' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: true },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="std-early-engagement-incomplete-flag-on">Standard supervision (early engagement incomplete, newEarlyEngagementIdentification on)</h3>
      <p class="govuk-body">Triggered by <code>currentPhase.phase.code: "STD"</code> with <code>flags.newEarlyEngagementIdentification: true</code> while <code>earlyEngagement.completed</code> (2) is less than <code>earlyEngagement.weeks</code> (3). The early engagement stage is shown instead of the supervision stage, with the next appointment and action buttons:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": <mark style="background:#ffdd00;">"STD"</mark>, "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": <mark style="background:#ffdd00;">2</mark>
  },
  "flags": { "newEarlyEngagementIdentification": <mark style="background:#ffdd00;">true</mark> },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": { "allowance": 12, "scheduled": 1, "completed": 4 }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": { "status": { "code": "B", "description": "Released - On Licence" } },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' } },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 2 },
        flags: { newEarlyEngagementIdentification: true },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="std-early-engagement-incomplete-flag-off">Standard supervision (early engagement incomplete, newEarlyEngagementIdentification off)</h3>
      <p class="govuk-body">Triggered by <code>currentPhase.phase.code: "STD"</code> with <code>flags.newEarlyEngagementIdentification: false</code> (or omitted). The early engagement counts are ignored and the normal supervision stage is shown:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": <mark style="background:#ffdd00;">"STD"</mark>, "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": <mark style="background:#ffdd00;">2</mark>
  },
  "flags": { "newEarlyEngagementIdentification": <mark style="background:#ffdd00;">false</mark> },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": { "allowance": 12, "scheduled": 1, "completed": 4 }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": { "status": { "code": "B", "description": "Released - On Licence" } },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' } },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 2 },
        flags: { newEarlyEngagementIdentification: false },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="fthrd-early-engagement-incomplete-flag-on">Final third (early engagement incomplete, newEarlyEngagementIdentification on)</h3>
      <p class="govuk-body">Triggered by <code>currentPhase.phase.code: "FTHRD"</code> with <code>flags.newEarlyEngagementIdentification: true</code> while <code>earlyEngagement.completed</code> (2) is less than <code>earlyEngagement.weeks</code> (3). The early engagement stage is shown instead of the final third stage, with the next appointment and action buttons:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": <mark style="background:#ffdd00;">"FTHRD"</mark>, "description": "Final Third" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": <mark style="background:#ffdd00;">2</mark>
  },
  "flags": { "newEarlyEngagementIdentification": <mark style="background:#ffdd00;">true</mark> },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": { "allowance": 12, "scheduled": 1, "completed": 4 }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": { "status": { "code": "B", "description": "Released - On Licence" } },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'FTHRD', description: 'Final Third' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' } },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 2 },
        flags: { newEarlyEngagementIdentification: true },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="fthrd-early-engagement-incomplete-flag-off">Final third (early engagement incomplete, newEarlyEngagementIdentification off)</h3>
      <p class="govuk-body">Triggered by <code>currentPhase.phase.code: "FTHRD"</code> with <code>flags.newEarlyEngagementIdentification: false</code> (or omitted). The early engagement counts are ignored and the normal final third stage is shown:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": <mark style="background:#ffdd00;">"FTHRD"</mark>, "description": "Final Third" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": <mark style="background:#ffdd00;">2</mark>
  },
  "flags": { "newEarlyEngagementIdentification": <mark style="background:#ffdd00;">false</mark> },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": { "allowance": 12, "scheduled": 1, "completed": 4 }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": { "status": { "code": "B", "description": "Released - On Licence" } },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'FTHRD', description: 'Final Third' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' } },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 2 },
        flags: { newEarlyEngagementIdentification: false },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      </div>

      <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-in-flight-conditional">

      <h3 class="govuk-heading-s" id="day-1">Day 1</h3>
      <p class="govuk-body">Triggered by a missing <code>currentPhase</code> ("currentPhase" object will not be returned from the API), shown on day 1 before any phase has been calculated:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 0,
    "completed": 0
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 0,
      "scheduled": 0,
      "completed": 0
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "inFlight": true,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [{
      "isPrimarySentence": true,
      "type": { "isCustodial": true },
      "custody": { "status": { "code": "B", "description": "Released - On Licence" }, "finalThirdDate": "2026-08-06" },
      "inBreach": false,
      "endDate": "2027-08-30"
    },
    {
      "type": { "isCustodial": true },
      "custody": { "status": { "code": "B", "description": "Released - On Licence" }, "finalThirdDate": "2026-08-06" },
      "inBreach": false,
      "endDate": "2027-08-30",
      "isPrimarySentence": false
    }
  ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        oasysReviewHref: '#',
        historyHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          inFlight: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          },
          {
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30',
            isPrimarySentence: false
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 0, completed: 0 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 0, scheduled: 0, completed: 0 } }
      }) }}

      <h3 class="govuk-heading-s" id="day-1-or-shortly-after">Day 1 or shortly after</h3>
      <p class="govuk-body">Triggered by <code>currentPhase.phase.code: "SPNS"</code> (not yet started), shown on day 1 or shortly after once a phase has been calculated but supervision hasn't started:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": <mark style="background:#ffdd00;">"SPNS"</mark>,
      "description": "Not yet started"
    },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 0,
    "completed": 0
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 0,
      "scheduled": 0,
      "completed": 0
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "inFlight": true,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [ {
      "isPrimarySentence": true,
      "type": { "isCustodial": true },
      "custody": { "status": { "code": "B", "description": "Released - On Licence" }, "finalThirdDate": "2026-08-06" },
      "inBreach": false,
      "endDate": "2027-08-30"
    },
    {
      "type": { "isCustodial": true },
      "custody": { "status": { "code": "B", "description": "Released - On Licence" }, "finalThirdDate": "2026-08-06" },
      "inBreach": false,
      "endDate": "2027-08-30"
    }]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'SPNS', description: 'Not yet started' }, endDate: '2027-08-31' },
        oasysReviewHref: '#',
        historyHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          inFlight: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          },
          {
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 0, completed: 0 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 0, scheduled: 0, completed: 0 } }
      }) }}

      </div>

      <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-prevent-concerns-conditional">

      <h3 class="govuk-heading-s" id="prevent-concerns">Prevent Concerns</h3>
      <p class="govuk-body">Triggered by <code>context.preventConcerns: true</code>, which can apply alongside any phase that shows the supervision appointments column - shown here during standard supervision (<code>currentPhase.phase.code: "STD"</code>):</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "STD", "description": "Standard Supervision" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "preventConcerns": <mark style="background:#ffdd00;">true</mark>,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'STD', description: 'Standard Supervision' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          preventConcerns: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      <h3 class="govuk-heading-s" id="prevent-concerns-final-third">Prevent Concerns (final third)</h3>
      <p class="govuk-body">The same <code>context.preventConcerns: true</code> flag also applies during the final third phase (<code>currentPhase.phase.code: "FTHRD"</code>):</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": <mark style="background:#ffdd00;">"FTHRD"</mark>, "description": "Final Third" },
    "endDate": "2027-08-31"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 3,
    "completed": 4
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": {
      "allowance": 12,
      "scheduled": 1,
      "completed": 4
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "preventConcerns": <mark style="background:#ffdd00;">true</mark>,
    "finalThirdEligibility": { "eligible": true },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        currentPhase: { phase: { code: 'FTHRD', description: 'Final Third' }, endDate: '2027-08-31' },
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          preventConcerns: true,
          finalThirdEligibility: { eligible: true },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 3, completed: 4 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

      </div>

    <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-provisional-conditional">

      <h3 class="govuk-heading-s" id="provisional">Provisional</h3>

      <p class="govuk-body">The provisional tier is displayed when <code>provisional: true</code>.</p>
      <p class="govuk-body">The provisional flag is supplied by the tier API calculation. <code>currentPhase</code> is absent here, as it typically is while the tier calculation is still provisional and a phase hasn't been calculated yet.</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "provisional": true,
  "oasysReviewHref": "#",
  "historyHref": "#",
  "tierScore": "C",
  "tag": {
    "text": "Provisional",
    "color": "orange"
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  },
  "earlyEngagement": { "endDate": "2026-09-28", "weeks": 0, "completed": 0 },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": { "allowance": 0, "scheduled": 0, "completed": 0 }
  }
}</code></pre>
  </div>
</details>

      {{ supervisionPackage({
        provisional: true,
        oasysReviewHref: '#',
        historyHref: '#',
        tierScore: 'C',
        tag: { text: 'Provisional', color: 'orange' },
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 0, completed: 0 },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 0, scheduled: 0, completed: 0 } }
      }) }}

      <h3 class="govuk-heading-s" id="provisional-in-custody-no-phase">Provisional and in custody (no currentPhase)</h3>
      <p class="govuk-body"><code>provisional</code>/<code>tierScore</code> and <code>currentPhase</code>/custody both ultimately reflect the same Delius case record for this person - they're just fetched via two separate downstream calls (the tier calculation API and the supervision package API) that the frontend merges, so both can genuinely be true for the same person at once (see the <a class="govuk-link" href="#in-custody">In Custody</a> example). Here, <code>currentPhase</code> is absent (before the supervision package go-live date), so the panel is full width and, because the tier is provisional, the OASys review prompt reads "Complete an OASys review" (the same wording as a <code>MISSING</code> tier, see <a class="govuk-link" href="#recalled">Recalled</a>):</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "tierScore": "C",
  "tag": { "text": "Provisional", "color": "orange" },
  "provisional": <mark style="background:#ffdd00;">true</mark>,
  "oasysReviewHref": "#",
  "historyHref": "#",
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "inFlight": true,
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "R", "description": "In Custody" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: 'Provisional', color: 'orange' },
        provisional: true,
        oasysReviewHref: '#',
        historyHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          inFlight: true,
          sentences: [{
            isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'R', description: 'In Custody' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        }
      }) }}

      <h3 class="govuk-heading-s" id="provisional-in-custody-sent">Provisional and in custody (currentPhase SENT)</h3>
      <p class="govuk-body">Once the supervision package has gone live, a person genuinely in custody has <code>currentPhase.phase.code: "SENT"</code> (see <a class="govuk-link" href="#sent-not-a-recognised-phase-code">SENT example</a>). <code>SENT</code> is not a recognised phase code, so this example needs <code>provisional: true</code> to render the panel. Although <code>context.inFlight: true</code> is set, the OASys review prompt is not shown for <code>SENT</code>; that prompt is limited to <code>SPNS</code> or a missing phase. The panel renders at two-thirds width, with an extra message not seen elsewhere: "We will calculate the supervision package once the tier is confirmed."</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": <mark style="background:#ffdd00;">"SENT"</mark>, "description": "In custody" }
  },
  "tierScore": "C",
  "tag": { "text": "Provisional", "color": "orange" },
  "provisional": true,
  "oasysReviewHref": "#",
  "historyHref": "#",
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "inFlight": <mark style="background:#ffdd00;">true</mark>,
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "R", "description": "In Custody" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-02-18"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        currentPhase: { phase: { code: 'SENT', description: 'In custody' } },
        tierScore: 'C',
        tag: { text: 'Provisional', color: 'orange' },
        provisional: true,
        oasysReviewHref: '#',
        historyHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          inFlight: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'R', description: 'In Custody' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-02-18'
          }]
        }
      }) }}

      <h3 class="govuk-heading-s" id="provisional-with-supervision-package">Provisional with a supervision package (currentPhase STD)</h3>
      <p class="govuk-body">When <code>provisional: true</code> is set alongside a recognised phase code (here <code>STD</code>), the supervision package is shown with a warning above it: "The supervision package shown may change. It is based on data that needs review." The same warning is shown when <code>currentPhase.phase.code</code> is <code>SPNS</code> (see <a class="govuk-link" href="#day-1-or-shortly-after">Day 1 or shortly after</a>), whether or not the tier is provisional.</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": <mark style="background:#ffdd00;">"STD"</mark>, "description": "Standard" }
  },
  "provisional": <mark style="background:#ffdd00;">true</mark>,
  "tierScore": "C",
  "tag": { "text": "Provisional", "color": "orange" },
  "oasysReviewHref": "#",
  "historyHref": "#",
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": {
          "status": { "code": "B", "description": "Released - On Licence" },
          "finalThirdDate": "2026-08-06"
        },
        "inBreach": false,
        "endDate": "2027-08-30"
      }
    ]
  },
  "currentYear": {
    "endDate": "2027-08-31",
    "appointments": { "allowance": 12, "scheduled": 1, "completed": 4 }
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        currentPhase: { phase: { code: 'STD', description: 'Standard' } },
        provisional: true,
        tierScore: 'C',
        tag: { text: 'Provisional', color: 'orange' },
        oasysReviewHref: '#',
        historyHref: '#',
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' }, finalThirdDate: '2026-08-06' },
            inBreach: false,
            endDate: '2027-08-30'
          }]
        },
        currentYear: { endDate: '2027-08-31', appointments: { allowance: 12, scheduled: 1, completed: 4 } }
      }) }}

    </div>

    <div class="govuk-radios__conditional govuk-radios__conditional--hidden" id="stage-error-conditional">

      <h3 class="govuk-heading-s" id="error">Error</h3>
      <p class="govuk-body">Triggered by <code>status: 500</code>, which indicates the supervision package API call failed. The component then ignores <code>currentPhase</code>/<code>context</code> and renders a reduced, warning-only view: a grey "Unavailable" tag, a warning that the package information is unavailable while it's being recalculated, no tier score or tier-history link, and no progress panel.</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "status": <mark style="background:#ffdd00;">500</mark>
}</code></pre>
  </div>
</details>

      {{ supervisionPackage({
        tierScore: 'test',
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        timestamp: '',
        status: 500,
        error: '',
        path: ''
      }) }}

    </div>

    <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h2 class="govuk-heading-m" id="final-third-progress-national-security-division-cases">Final third progress National Security Division cases</h2>
      <p class="govuk-body">Displays the final third progress card.</p>
      <p class="govuk-body">The status is "In progress" when the final third date is before today's date</p>
      <p class="govuk-body">This is triggered by the following fields in the current phase supervision package api</p>

      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
        "context": {
          "nationalSecurityDivision": true,
          "finalThirdEligibility": {
            "eligible": true,
            "since": "2026-07-10"
          },
          "sentences": [
            {
              "isPrimarySentence": true,
              "endDate": "2027-01-07",
              "type": {
                "isCustodial": true
              },
              "custody": {
                "finalThirdDate": "2025-11-07"
              }
            }
          ]
        }
      }</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        context: {
          date: '2026-07-15T10:02:47.256918704+01:00',
          gender: 'Male',
          integratedOffenderManagementRedRated: true,
          offenderPersonalDisorderPathway: false,
          intensiveSupervisionCourt: false,
          nationalSecurityDivision: true,
          finalThirdEligibility: { eligible: true, since: '2026-07-10' },
          sentences: [
            { isPrimarySentence: true,
              eventNumber: '1',
              startDate: '2026-07-08',
              endDate: '2027-01-07',
              supervisionPackage: { code: 'SPA', description: 'A' },
              type: {
                code: '307',
                description: 'Adult Custody < 12m',
                isCustodial: true
              },
              custody: {
                status: { code: 'B', description: 'Released - On Licence' },
                finalThirdDate: '2025-11-07',
                releases: [ { releaseDate: '2026-07-10' } ]
              }
            }
          ]
        }
      }) }}

      <p class="govuk-body">The status is "Not started" when the final third date is after today's date</p>
      <p class="govuk-body">This is triggered by the following fields in the current phase supervision package api</p>

      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
        "context": {
          "nationalSecurityDivision": true,
          "finalThirdEligibility": {
            "eligible": true,
            "since": "2026-07-10"
          },
          "sentences": [
            {
              "isPrimarySentence": true,
              "endDate": "2027-01-07",
              "type": {
                "isCustodial": true
              },
              "custody": {
                "finalThirdDate": "2027-11-07"
              }
            }
          ]
        }
      }</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        allAppointmentsHref: '#',
        arrangeAppointmentHref: '#',
        context: {
          name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          date: '2026-07-15T10:02:47.256918704+01:00',
          gender: 'Male',
          integratedOffenderManagementRedRated: true,
          offenderPersonalDisorderPathway: false,
          intensiveSupervisionCourt: false,
          nationalSecurityDivision: true,
          finalThirdEligibility: { eligible: true, since: '2026-07-10' },
          sentences: [
            { isPrimarySentence: true,
              eventNumber: '1',
              startDate: '2026-07-08',
              endDate: '2027-01-07',
              supervisionPackage: { code: 'SPA', description: 'A' },
              type: {
                code: '307',
                description: 'Adult Custody < 12m',
                isCustodial: true
              },
              custody: {
                status: { code: 'B', description: 'Released - On Licence' },
                finalThirdDate: '2027-11-07',
                releases: [ { releaseDate: '2026-07-10' } ]
              }
            }
          ]
        }
      }) }}

      <p class="govuk-body">The status is "Ended" when the sentence end date is before today's date</p>
      <p class="govuk-body">This is triggered by the following fields in the current phase supervision package api</p>

      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
        "context": {
          "nationalSecurityDivision": true,
          "finalThirdEligibility": {
            "eligible": true,
            "since": "2026-07-10"
          },
          "sentences": [
            {
              "isPrimarySentence": true,
              "endDate": "2024-01-07",
              "type": {
                "isCustodial": true
              },
              "custody": {
                "finalThirdDate": "2025-11-07"
              }
            }
          ]
        }
      }</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        allAppointmentsHref: '#',
        arrangeAppointmentHref: '#',
        context: {
          date: '2026-07-15T10:02:47.256918704+01:00',
          gender: 'Male',
          integratedOffenderManagementRedRated: true,
          offenderPersonalDisorderPathway: false,
          intensiveSupervisionCourt: false,
          nationalSecurityDivision: true,
          finalThirdEligibility: { eligible: true, since: '2026-07-10' },
          sentences: [
            { isPrimarySentence: true,
              eventNumber: '1',
              startDate: '2024-01-07',
              endDate: '2024-01-07',
              supervisionPackage: { code: 'SPA', description: 'A' },
              type: {
                code: '307',
                description: 'Adult Custody < 12m',
                isCustodial: true
              },
              custody: {
                status: { code: 'B', description: 'Released - On Licence' },
                finalThirdDate: '2025-11-07',
                releases: [ { releaseDate: '2026-07-10' } ]
              }
            }
          ]
        }
      }) }}

      <h3 class="govuk-heading-s" id="final-third-progress-spna">Final third progress still renders when phase code is SPNA (Does not apply)</h3>
      <p class="govuk-body">Even when <code>currentPhase.phase.code</code> is <code>SPNA</code> ("Does not apply" - normally meaning no supervision package renders at all), the final third progress card still renders if <code>context.nationalSecurityDivision</code> is <code>true</code> and the person is eligible for the final third with a custodial sentence. This check happens before the standard supervision package eligibility check.</p>
      <p class="govuk-body">This is triggered by the following fields in the current phase supervision package api</p>

      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
        "currentPhase": { "phase": { "code": "SPNA", "description": "Does not apply" } },
        "context": {
          "nationalSecurityDivision": true,
          "finalThirdEligibility": {
            "eligible": true,
            "since": "2026-07-10"
          },
          "sentences": [
            {
              "isPrimarySentence": true,
              "endDate": "2027-01-07",
              "type": {
                "isCustodial": true
              },
              "custody": {
                "finalThirdDate": "2025-11-07"
              }
            }
          ]
        }
      }</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        currentPhase: {
          phase: { code: 'SPNA', description: 'Does not apply' }
        },
        context: {
          name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          date: '2026-07-15T10:02:47.256918704+01:00',
          gender: 'Male',
          integratedOffenderManagementRedRated: false,
          offenderPersonalDisorderPathway: false,
          intensiveSupervisionCourt: false,
          nationalSecurityDivision: true,
          finalThirdEligibility: { eligible: true, since: '2026-07-10' },
          sentences: [
            { isPrimarySentence: true,
              eventNumber: '1',
              startDate: '2026-07-08',
              endDate: '2027-01-07',
              supervisionPackage: { code: 'SPA', description: 'A' },
              type: {
                code: '307',
                description: 'Adult Custody < 12m',
                isCustodial: true
              },
              custody: {
                status: { code: 'B', description: 'Released - On Licence' },
                finalThirdDate: '2025-11-07',
                releases: [ { releaseDate: '2026-07-10' } ]
              }
            }
          ]
        }
      }) }}

      <p class="govuk-body">The final third progress card is only shown when <code>context.nationalSecurityDivision</code> is <code>true</code>. When it is <code>false</code>, the standard supervision package is shown instead, with the "Final third" stage panel.</p>
      <p class="govuk-body">This is triggered by the following fields in the current phase supervision package api</p>

      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
        "currentPhase": { "phase": { "code": "FTHRD" } },
        "context": {
          "nationalSecurityDivision": false,
          "finalThirdEligibility": {
            "eligible": true,
            "since": "2026-07-10"
          },
          "sentences": [
            {
              "isPrimarySentence": true,
              "endDate": "2027-01-07",
              "type": {
                "isCustodial": true
              },
              "custody": {
                "finalThirdDate": "2025-11-07"
              }
            }
          ]
        }
      }</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        allAppointmentsHref: '#',
        arrangeAppointmentHref: '#',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        crn: 'X991651',
        nextAppointment: {
          date: '2026-08-19T15:15:00+01:00',
          description: 'Planned Telephone Contact (NS)',
          href: '#'
        },
        currentPhase: {
          phase: { code: 'FTHRD', description: 'Final Third' },
          supervisionPackage: { code: 'SPA', description: 'A' },
          eventNumber: '1',
          startDate: '2026-01-01',
          endDate: '2026-04-01'
        },
        earlyEngagement: {
          startDate: '2026-07-10T00:00:00Z',
          endDate: '2026-10-31T00:00:00Z',
          weeks: 12,
          completed: 12
        },
        currentYear: {
          startDate: '2026-07-08',
          endDate: '2027-01-07',
          isFirstYear: true,
          appointments: { allowance: 46, scheduled: 2, completed: 20 }
        },
        context: {
          name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          date: '2026-07-15T10:02:47.256918704+01:00',
          gender: 'Male',
          integratedOffenderManagementRedRated: false,
          offenderPersonalDisorderPathway: false,
          intensiveSupervisionCourt: false,
          nationalSecurityDivision: false,
          finalThirdEligibility: { eligible: true, since: '2026-07-10' },
          sentences: [
            { isPrimarySentence: true,
              eventNumber: '1',
              startDate: '2026-07-08',
              endDate: '2027-01-07',
              supervisionPackage: { code: 'SPA', description: 'A' },
              type: {
                code: '307',
                description: 'Adult Custody < 12m',
                isCustodial: true
              },
              custody: {
                status: { code: 'B', description: 'Released - On Licence' },
                finalThirdDate: '2025-11-07',
                releases: [ { releaseDate: '2026-07-10' } ]
              },
              inBreach: false
            }
          ]
        }
      }) }}

      <p class="govuk-body">The stage panel is driven by <code>currentPhase.phase.code</code>, not by <code>context.finalThirdEligibility</code>. So a PoP can be eligible for the final third while <code>currentPhase.phase.code</code> is still <code>'STD'</code>, in which case the "Standard supervision" stage panel is shown rather than the "Final third" one.</p>
      <p class="govuk-body">This is triggered by the following fields in the current phase supervision package api</p>

      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
        "currentPhase": { "phase": { "code": "STD" } },
        "context": {
          "nationalSecurityDivision": false,
          "finalThirdEligibility": {
            "eligible": true,
            "since": "2026-07-10"
          },
          "sentences": [
            {
              "isPrimarySentence": true,
              "endDate": "2027-01-07",
              "type": {
                "isCustodial": true
              },
              "custody": {
                "finalThirdDate": "2025-11-07"
              }
            }
          ]
        }
      }</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        allAppointmentsHref: '#',
        arrangeAppointmentHref: '#',
        deliusBaseURL: 'https://ndelius.test.probation.service.justice.gov.uk',
        crn: 'X991651',
        nextAppointmentHref: '#',
        nextAppointment: {
          id: '2511051671',
          date: "2026-08-25",
          startTime: "12:00:00",
          type: {
            code: "COAP",
            description: "Planned Office Visit (NS)"
          }
        },
        currentPhase: {
          phase: { code: 'STD', description: 'Standard Supervision' },
          supervisionPackage: { code: 'SPA', description: 'A' },
          eventNumber: '1',
          startDate: '2026-01-01',
          endDate: '2026-04-01'
        },
        earlyEngagement: {
          startDate: '2026-07-10T00:00:00Z',
          endDate: '2026-10-31T00:00:00Z',
          weeks: 12,
          completed: 12
        },
        currentYear: {
          startDate: '2026-07-08',
          endDate: '2027-01-07',
          isFirstYear: true,
          appointments: { allowance: 46, scheduled: 2, completed: 20 }
        },
        context: {
          name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          date: '2026-07-15T10:02:47.256918704+01:00',
          gender: 'Male',
          integratedOffenderManagementRedRated: false,
          offenderPersonalDisorderPathway: false,
          intensiveSupervisionCourt: false,
          nationalSecurityDivision: false,
          finalThirdEligibility: { eligible: true, since: '2026-07-10' },
          sentences: [
            { isPrimarySentence: true,
              eventNumber: '1',
              startDate: '2026-07-08',
              endDate: '2027-01-07',
              supervisionPackage: { code: 'SPA', description: 'A' },
              type: {
                code: '307',
                description: 'Adult Custody < 12m',
                isCustodial: true
              },
              custody: {
                status: { code: 'B', description: 'Released - On Licence' },
                finalThirdDate: '2025-11-07',
                releases: [ { releaseDate: '2026-07-10' } ]
              },
              inBreach: false
            }
          ]
        }
      }) }}

      <h3 class="govuk-heading-s" id="spna-does-not-apply">SPNA for an Intensive Supervision Court case (nothing renders)</h3>
      <p class="govuk-body"><code>currentPhase.phase.code: "SPNA"</code> ("Does not apply") is also set for Intensive Supervision Court (ISC) cases, not just National Security Division ones. Since the exception above specifically requires <code>context.nationalSecurityDivision</code> to be <code>true</code>, an ISC-only case doesn't qualify for it, and correctly renders nothing at all - there is no supervision package to show:</p>

      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": { "phase": { "code": <mark style="background:#ffdd00;">"SPNA"</mark>, "description": "Does not apply" } },
  "context": {
    "intensiveSupervisionCourt": <mark style="background:#ffdd00;">true</mark>,
    "nationalSecurityDivision": false,
    "sentences": [
      { "isPrimarySentence": true, "type": { "isCustodial": false } }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        currentPhase: { phase: { code: 'SPNA', description: 'Does not apply' } },
        context: {
          name: { forename: 'Gracie' },
          intensiveSupervisionCourt: true,
          nationalSecurityDivision: false,
          sentences: [{ isPrimarySentence: true, type: { isCustodial: false } }]
        }
      }) }}
      <p class="govuk-body"><em>(Nothing is shown above - this is the expected, correct output for this data.)</em></p>

      <h3 class="govuk-heading-s" id="spna-nsd-not-final-third-eligible">SPNA for a National Security Division case, not final third eligible (nothing renders)</h3>
      <p class="govuk-body"><code>currentPhase.phase.code: "SPNA"</code> always suppresses the standard supervision package, regardless of <code>context.nationalSecurityDivision</code> - the final third progress card is the <strong>only</strong> exception, and it additionally requires <code>finalThirdEligibility.eligible: true</code>, a custodial sentence, and a <code>custody.finalThirdDate</code> (see <a class="govuk-link" href="#final-third-progress-spna">Final third progress still renders when phase code is SPNA</a>). A community sentence with <code>nationalSecurityDivision: true</code> but <code>finalThirdEligibility.eligible: false</code> meets none of those, so it correctly renders nothing:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": { "phase": { "code": <mark style="background:#ffdd00;">"SPNA"</mark>, "description": "SP Do Not Apply" } },
  "context": {
    "nationalSecurityDivision": <mark style="background:#ffdd00;">true</mark>,
    "finalThirdEligibility": { "eligible": <mark style="background:#ffdd00;">false</mark> },
    "sentences": [
      { "isPrimarySentence": true, "type": { "isCustodial": false }, "inBreach": false }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        currentPhase: { phase: { code: 'SPNA', description: 'SP Do Not Apply' } },
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Female',
          nationalSecurityDivision: true,
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true, type: { isCustodial: false }, inBreach: false }]
        }
      }) }}
      <p class="govuk-body"><em>(Nothing is shown above - this is the expected, correct output for this data.)</em></p>

      <h2 class="govuk-heading-m" id="sentence-type-heading">Sentence type heading</h2>
      <p class="govuk-body">The "Supervision package" heading is suffixed with a sentence type description, derived from <code>context</code> via the <code>sentenceType</code> filter.</p>

      <h3 class="govuk-heading-s" id="custodial-sentence">Custodial sentence</h3>
      <p class="govuk-body">This is triggered by the following fields in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "sentences": [
      { "isPrimarySentence": true, "supervisionPackage": { "code": "SPA" }, "type": { "isCustodial": true } }
    ]
  }
}</code></pre>
  </div>
</details>
      <p class="govuk-body">This is triggered when at least one non-<code>SPX</code> sentence has <code>type.isCustodial === true</code>.</p>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        context: {
                  name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          sentences: [
            { isPrimarySentence: true, supervisionPackage: { code: 'SPA' }, type: { isCustodial: true } }
          ]
        }
      }) }}

      <h3 class="govuk-heading-s" id="community-sentence">Community sentence</h3>
      <p class="govuk-body">This is triggered by the following fields in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "sentences": [
      { "isPrimarySentence": true, "supervisionPackage": { "code": "SPA" }, "type": { "isCustodial": false } }
    ]
  }
}</code></pre>
  </div>
</details>
      <p class="govuk-body">This is triggered when every primary sentence has <code>type.isCustodial === false</code>.</p>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        context: {
                  name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          sentences: [
            { isPrimarySentence: true, supervisionPackage: { code: 'SPA' }, type: { isCustodial: false } }
          ]
        }
      }) }}

      <h3 class="govuk-heading-s" id="life-sentence">Life sentence</h3>
      <p class="govuk-body">This is triggered by the following field in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "liferCategory": { "code": "LF03" }
  }
}</code></pre>
  </div>
</details>
      <p class="govuk-body">This is triggered by <code>context.liferCategory</code> being present with a code other than <code>'LF01'</code> or <code>'LF02'</code>.</p>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        context: {
                  name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          liferCategory: { code: 'LF03' },
          sentences: [
            { isPrimarySentence: true, supervisionPackage: { code: 'SPA' }, type: { isCustodial: true } }
          ]
        }
      }) }}

      <h3 class="govuk-heading-s" id="imprisonment-for-public-protection">Imprisonment for Public Protection</h3>
      <p class="govuk-body">This is triggered by the following field in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "liferCategory": { "code": "LF01" }
  }
}</code></pre>
  </div>
</details>
      <p class="govuk-body">This is triggered by <code>context.liferCategory.code === 'LF01'</code>.</p>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        context: {
                  name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          liferCategory: { code: 'LF01' },
          sentences: [
            { isPrimarySentence: true, supervisionPackage: { code: 'SPA' }, type: { isCustodial: true } }
          ]
        }
      }) }}

      <h3 class="govuk-heading-s" id="extended-determinate-sentence">Extended determinate sentence</h3>
      <p class="govuk-body">This is triggered by the following field in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "liferCategory": { "code": "LF02" }
  }
}</code></pre>
  </div>
</details>
      <p class="govuk-body">This is triggered by <code>context.liferCategory.code === 'LF02'</code>.</p>
      {{ supervisionPackage({
        tierScore: 'C',
        tag: { text: null, color: null },
        historyHref: '#',
        historyText: 'View tier change history',
        context: {
                  name: {
            forename: 'Stuart',
            surname: 'Morris'
          },
          liferCategory: { code: 'LF02' },
          sentences: [
            { isPrimarySentence: true, supervisionPackage: { code: 'SPA' }, type: { isCustodial: true } }
          ]
        }
      }) }}

      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h2 class="govuk-heading-m" id="known-issues">Known issues</h2>
      <p class="govuk-body">These examples deliberately reproduce real bugs, so support staff can recognise them if seen in production.</p>

      <h3 class="govuk-heading-s" id="negative-max-appointments">Negative maximum appointments (early engagement)</h3>
      <p class="govuk-body">Jira reference: <a class="govuk-link" href="https://dsdmoj.atlassian.net/browse/MAN-3473">MAN-3473</a> - "Early engagement text can show a negative number of appointments".</p>
      <p class="govuk-body"><strong>Bug:</strong> during early engagement (<code>phaseCode: "INIT"</code>), <code>_early-engagement.njk</code> calculates "maximum appointments for the rest of this sentence year" as <code>currentYear.appointments.allowance - earlyEngagement.weeks</code>. <code>allowance</code> is already a pro-rated total that accounts for early engagement, while <code>weeks</code> is a fixed policy duration - subtracting one from the other is a unit mismatch, not just a missing floor at 0. It shows a negative number whenever a sentence ends before the fixed early-engagement window would finish, so the pro-rated allowance drops below the number of weeks. The same calculation is duplicated in <code>supervision-package-summary/template.njk</code>: <code>{% raw %}{{ (params.currentYear.appointments.allowance | int(0)) - (params.earlyEngagement.weeks | int(0)) }}{% endraw %}</code>.</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-10-15"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": <mark style="background:#ffdd00;">12</mark>,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2026-10-20",
    "appointments": {
      "allowance": <mark style="background:#ffdd00;">5</mark>,
      "scheduled": 0,
      "completed": 1
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": { "status": { "code": "B", "description": "Released - On Licence" } },
        "inBreach": false,
        "endDate": "2026-10-20"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-10-15' },
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' } },
            inBreach: false,
            endDate: '2026-10-20'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 12, completed: 1 },
        currentYear: { endDate: '2026-10-20', appointments: { allowance: 5, scheduled: 0, completed: 1 } }
      }) }}

      <h3 class="govuk-heading-s" id="negative-remaining-appointments">Negative "Remaining" appointments (early engagement progress bar)</h3>
      <p class="govuk-body">Jira reference: <a class="govuk-link" href="https://dsdmoj.atlassian.net/browse/MAN-3478">MAN-3478</a> - "Early engagement progress can show more appointments completed than required (negative "Remaining")".</p>
      <p class="govuk-body"><strong>Bug:</strong> in <code>_progress-bar.njk</code>, during early engagement (<code>phaseCode: "INIT"</code>), <code>allowance</code> correctly switches to <code>earlyEngagement.weeks</code>, but <code>completed</code> always uses <code>currentYear.appointments.completed</code> (the whole sentence year's total) instead of <code>earlyEngagement.completed</code>. This mismatch can show "X of Y used" with X greater than Y, and "Remaining" (<code>allowance - completed</code>) has no floor at 0, so it can go negative.</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": { "code": "INIT", "description": "Early Engagement" },
    "endDate": "2026-10-15"
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": <mark style="background:#ffdd00;">12</mark>,
    "completed": 1
  },
  "currentYear": {
    "endDate": "2026-10-20",
    "appointments": {
      "allowance": 46,
      "scheduled": 0,
      "completed": <mark style="background:#ffdd00;">13</mark>
    }
  },
  "context": {
    "name": { "forename": "Gracie", "surname": "Beatty" },
    "gender": "Male",
    "finalThirdEligibility": { "eligible": false },
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": { "isCustodial": true },
        "custody": { "status": { "code": "B", "description": "Released - On Licence" } },
        "inBreach": false,
        "endDate": "2027-06-20"
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackage({
        tierScore: 'C',
        historyHref: '#',
        arrangeAppointmentHref: '#',
        allAppointmentsHref: '#',
        currentPhase: { phase: { code: 'INIT', description: 'Early Engagement' }, endDate: '2026-10-15' },
        context: {
          name: { forename: 'Gracie', surname: 'Beatty' },
          gender: 'Male',
          finalThirdEligibility: { eligible: false },
          sentences: [{ isPrimarySentence: true,
            type: { isCustodial: true },
            custody: { status: { code: 'B', description: 'Released - On Licence' } },
            inBreach: false,
            endDate: '2027-06-20'
          }]
        },
        earlyEngagement: { endDate: '2026-09-28', weeks: 12, completed: 1 },
        currentYear: { endDate: '2027-06-20', appointments: { allowance: 46, scheduled: 0, completed: 13 } }
      }) }}

      {% endif %}

      {% if showSupervisionPackageSummary %}
      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h1 class="govuk-heading-l" id="supervision-package-summary">Supervision Package Summary</h1>
      <h3 class="govuk-heading-s" id="early-engagement">Early engagement</h3>
      <p class="govuk-body">This is triggered by the following field in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": "INIT"
    }
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackageSummary({
        currentPhase: {
          phase: { code: 'INIT' }
        },
        context: {
          name: { forename: 'Stuart' },
          finalThirdEligibility: {
            eligible: false
          }
        },
        earlyEngagement: {
          startDate: '2026-08-06T13:46:16.916Z',
          endDate: '2026-08-06T13:46:16.916Z',
          weeks: 4,
          completed: 2
        },
        currentYear: {
          startDate: '2026-08-06',
          endDate: '2026-08-06',
          appointments: {
            allowance: 0,
            scheduled: 1,
            completed: 0
          }
        }
      }) }}

      <h3 class="govuk-heading-s" id="supervision-stage">Supervision stage</h3>
      <p class="govuk-body">This is triggered by the following field in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": "STD"
    }
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackageSummary({
        currentPhase: {
          phase: { code: 'STD' }
        },
        context: {
          name: { forename: 'Stuart' },
          finalThirdEligibility: {
            eligible: false
          }
        },
        earlyEngagement: {
          startDate: '2026-08-06T13:46:16.916Z',
          endDate: '2026-08-06T13:46:16.916Z',
          weeks: 0,
          completed: 0
        },
        currentYear: {
          startDate: '2026-08-06',
          endDate: '2026-08-06',
          appointments: {
            allowance: 4,
            scheduled: 1,
            completed: 2
          }
        }
      }) }}

      <h3 class="govuk-heading-s" id="supervision-stage-with-breach-warning">Supervision stage with breach warning</h3>
      <p class="govuk-body">This is triggered by the following fields in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": "STD"
    }
  },
  "context": {
    "sentences": [
      {
        "isPrimarySentence": true,
        "inBreach": true
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackageSummary({
        currentPhase: {
          phase: { code: 'STD' }
        },
        context: {
          name: { forename: 'Stuart' },
          finalThirdEligibility: {
            eligible: false
          },
          sentences: [
            { isPrimarySentence: true,
              inBreach: true
            }
          ]
        },
        earlyEngagement: {
          startDate: '2026-08-06T13:46:16.916Z',
          endDate: '2026-08-06T13:46:16.916Z',
          weeks: 0,
          completed: 0
        },
        currentYear: {
          startDate: '2026-08-06',
          endDate: '2026-08-06',
          appointments: {
            allowance: 4,
            scheduled: 1,
            completed: 2
          }
        }
      }) }}

      <h3 class="govuk-heading-s" id="supervision-stage-with-recall-warning">Supervision stage with recall warning</h3>
      <p class="govuk-body">This is triggered by the following fields in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": "STD"
    }
  },
  "context": {
    "recallStatus": {
      "code": "R",
      "description": "Recall"
    }
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackageSummary({
        currentPhase: {
          phase: { code: 'STD' }
        },
        context: {
          name: { forename: 'Stuart' },
          finalThirdEligibility: {
            eligible: false
          },
          recallStatus: {
            code: 'R',
            description: 'Recall'
          }
        },
        earlyEngagement: {
          startDate: '2026-08-06T13:46:16.916Z',
          endDate: '2026-08-06T13:46:16.916Z',
          weeks: 0,
          completed: 0
        },
        currentYear: {
          startDate: '2026-08-06',
          endDate: '2026-08-06',
          appointments: {
            allowance: 4,
            scheduled: 1,
            completed: 2
          }
        }
      }) }}

      <h3 class="govuk-heading-s" id="supervision-stage-with-all-appointments-used">Supervision stage with all appointments used</h3>
      <p class="govuk-body">This is triggered by the following fields in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "currentPhase": {
    "phase": {
      "code": "STD"
    }
  },
  "earlyEngagement": {
    "endDate": "2026-09-28",
    "weeks": 0,
    "completed": 0
  },
  "currentYear": {
    "appointments": {
      "allowance": 4,
      "scheduled": 1,
      "completed": 4
    }
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackageSummary({
        currentPhase: {
          phase: { code: 'STD' }
        },
        context: {
          name: { forename: 'Stuart' },
          finalThirdEligibility: {
            eligible: false
          }
        },
        earlyEngagement: {
          startDate: '2026-08-06T13:46:16.916Z',
          endDate: '2026-08-06T13:46:16.916Z',
          weeks: 0,
          completed: 0
        },
        currentYear: {
          startDate: '2026-08-06',
          endDate: '2026-08-06',
          appointments: {
            allowance: 4,
            scheduled: 1,
            completed: 4
          }
        }
      }) }}

      <h3 class="govuk-heading-s" id="final-third">Final third</h3>
      <p class="govuk-body">This is triggered by the following fields in the supervision package API response:</p>
      <details class="govuk-details app-json-details" data-module="govuk-details">
  <summary class="govuk-details__summary">
    <span class="govuk-details__summary-text">View example JSON</span>
  </summary>
  <div class="govuk-details__text">
  <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{
  "context": {
    "finalThirdEligibility": {
      "eligible": true
    },
    "nationalSecurityDivision": true,
    "sentences": [
      {
        "isPrimarySentence": true,
        "type": {
          "isCustodial": true
        },
        "custody": {
          "finalThirdDate": "2026-08-06"
        }
      }
    ]
  }
}</code></pre>
  </div>
</details>
      {{ supervisionPackageSummary({
        currentPhase: {
          phase: { code: 'STD' }
        },
        context: {
          name: { forename: 'Stuart' },
          nationalSecurityDivision: true,
          finalThirdEligibility: {
            eligible: true
          },
          sentences: [
            { isPrimarySentence: true,
              type: { isCustodial: true },
              custody: { finalThirdDate: '2026-08-06' }
            }
          ]
        },
        earlyEngagement: {
          startDate: '2026-08-06T13:46:16.916Z',
          endDate: '2026-08-06T13:46:16.916Z',
          weeks: 0,
          completed: 0
        },
        currentYear: {
          startDate: '2026-08-06',
          endDate: '2026-08-06',
          appointments: {
            allowance: 4,
            scheduled: 1,
            completed: 2
          }
        }
      }) }}
    {% endif %}

    {% if showWidget %}
      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h1 class="govuk-heading-l" id="widget">Widget</h1>
      <p class="govuk-body">The widget content is passed in as <code>html</code> (or <code>text</code>, or a <code>{% raw %}{% call %}{% endraw %}</code> block), so it can be any markup: one paragraph, several paragraphs, a list, or nothing. Choose an example below.</p>

      <div id="widget-example-menu">
        {{ mojButtonMenu({
          button: { text: 'Choose example', classes: 'govuk-button--secondary' },
          items: widgetMenuItems
        }) }}
      </div>

      {% for example in widgetParamsJson %}
      <div data-widget-preview data-widget-example="{{ example.id }}" hidden>
        <p class="govuk-body">Params passed in:</p>
        <pre class="govuk-body" style="background:#f3f2f1;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-word;"><code>{{ example.json }}</code></pre>
        {{ widget({
          color: example.colour,
          titleText: 'Appointment guidance',
          heading: example.heading,
          html: example.html
        }) }}
      </div>
      {% endfor %}
    {% endif %}

    {% if showRiskFlagBadge %}
      <hr class="govuk-section-break govuk-section-break--l govuk-section-break--visible">
      <h1 class="govuk-heading-l" id="risk-flag-badge">Risk flag badge</h1>

      <h3 class="govuk-heading-s" id="as-link">As link</h3>

      {{ riskFlagBadge({
        href: '#',
        text: 'Risk of foo - Very high',
        id: 'test-id',
        badgeClass: 'risk-badge--very-high'
      }) }}

      {{ riskFlagBadge({
        href: '#',
        text: 'Risk of bar - High',
        badgeClass: 'risk-badge--high'
      }) }}

      {{ riskFlagBadge({
        href: '#',
        text: 'Risk of baz - Medium',
        badgeClass: 'risk-badge--medium'
      }) }}

      {{ riskFlagBadge({
        href: '#',
        text: 'Risk of qux - Low',
        badgeClass: 'risk-badge--low'
      }) }}

      {{ riskFlagBadge({
        href: '#',
        text: 'Cohort badge',
        badgeClass: 'risk-badge--cohort'
      }) }}

      {{ riskFlagBadge({
        href: '#',
        text: 'Miscellaneous',
        badgeClass: 'risk-badge--misc'
      }) }}

      <h3 class="govuk-heading-s govuk-!-margin-top-4" id="no-link">No link</h3>

      {{ riskFlagBadge({
        text: 'Basic very high badge',
        badgeClass: 'risk-badge--very-high'
      }) }}

      {{ riskFlagBadge({
        text: 'Basic high badge',
        badgeClass: 'risk-badge--high'
      }) }}

      {{ riskFlagBadge({
        text: 'Basic medium badge',
        badgeClass: 'risk-badge--medium'
      }) }}

      {{ riskFlagBadge({
        text: 'Basic low badge',
        badgeClass: 'risk-badge--low'
      }) }}

      {{ riskFlagBadge({
        text: 'Basic miscellaneous badge',
        badgeClass: 'risk-badge--misc'
      }) }}
    {% endif %}
    </div>
  </main>

  <script type="module">
    import { initAll } from 'https://cdn.jsdelivr.net/npm/govuk-frontend@6.2.0/dist/govuk/govuk-frontend.min.js'
    initAll()

    import { ButtonMenu } from 'https://cdn.jsdelivr.net/npm/@ministryofjustice/frontend@12.0.0/moj/moj-frontend.min.js'
    document.querySelectorAll('[data-module="moj-button-menu"]').forEach(menu => new ButtonMenu(menu, {
      alignMenu: 'left',
      buttonText: 'Choose example',
      buttonClasses: 'govuk-button--secondary',
    }))

    // Contents links can point inside a hidden radio "conditional reveal" panel
    // (e.g. the Supervision Package scenarios). Select the matching radio first,
    // so govuk-frontend's own radios script reveals the panel before we scroll to it.
    function revealAndScrollToHash() {
      const hash = window.location.hash
      if (!hash || hash.length < 2) return
      const target = document.getElementById(hash.slice(1))
      if (!target) return
      const conditional = target.closest('.govuk-radios__conditional')
      if (conditional && conditional.id) {
        const radio = document.getElementById(conditional.id.replace(/-conditional$/, ''))
        if (radio) radio.click()
      }
      target.scrollIntoView()
    }

    revealAndScrollToHash()
    window.addEventListener('hashchange', revealAndScrollToHash)

    // Reveal all / hide all JSON example <details> blocks at once.
    document.getElementById('reveal-all-json').addEventListener('click', () => {
      document.querySelectorAll('.app-json-details').forEach(details => { details.open = true })
    })
    document.getElementById('hide-all-json').addEventListener('click', () => {
      document.querySelectorAll('.app-json-details').forEach(details => { details.open = false })
    })

    // Widget: show the example matching the selected menu item.
    let widgetExample = 'recalled'
    function updateWidget() {
      document.querySelectorAll('[data-widget-preview]').forEach(preview => {
        preview.hidden = preview.dataset.widgetExample !== widgetExample
      })
      document.querySelectorAll('#widget-example-menu [data-widget-example]').forEach(button => {
        const selected = button.dataset.widgetExample === widgetExample
        button.setAttribute('aria-pressed', String(selected))
      })
    }
    document.querySelectorAll('#widget-example-menu [data-widget-example]').forEach(button => {
      button.addEventListener('click', () => {
        widgetExample = button.dataset.widgetExample
        updateWidget()
      })
    })
    updateWidget()
  </script>
  <script>{{ personHeaderJs | safe }}</script>
</body>
</html>
`,
  {
    previewAge,
    showPopHeader,
    showPersonHeader,
    showUserNavigation,
    showSupervisionPackage,
    showSupervisionPackageSummary,
    showRiskFlagBadge,
    showWidget,
    widgetMenuItems,
    widgetParamsJson,
    personHeaderJs,
  },
)

fs.mkdirSync('preview', { recursive: true })
fs.writeFileSync('preview/index.html', html)

console.info('Preview written to preview/index.html')
