import showEarlyEngagementStage from './earlyEngagementStageTestHelper'

describe('earlyEngagementStageTestHelper', () => {
  const flags = { newEarlyEngagementIdentification: true }

  it('returns true when the flag is on and completed is below weeks', () => {
    expect(showEarlyEngagementStage({ flags, earlyEngagement: { completed: 1, weeks: 5 } })).toBe(true)
  })

  it('returns false when completed has reached weeks', () => {
    expect(showEarlyEngagementStage({ flags, earlyEngagement: { completed: 5, weeks: 5 } })).toBe(false)
  })

  describe('when earlyEngagement does not exist', () => {
    it.each`
      description                       | params
      ${'is absent'}                    | ${{ flags }}
      ${'is undefined'}                 | ${{ flags, earlyEngagement: undefined }}
      ${'is null'}                      | ${{ flags, earlyEngagement: null }}
      ${'is absent with a phase'}       | ${{ flags, currentPhase: { phase: { code: 'INIT' } } }}
      ${'is absent with context'}       | ${{ flags, context: { sentences: [] } }}
      ${'is absent and no flags given'} | ${{}}
    `('returns false when earlyEngagement $description', ({ params }) => {
      expect(showEarlyEngagementStage(params)).toBe(false)
    })
  })
})
