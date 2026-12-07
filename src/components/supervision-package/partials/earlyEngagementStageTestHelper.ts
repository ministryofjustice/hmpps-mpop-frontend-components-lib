type EarlyEngagementParams = {
  flags?: { newEarlyEngagementIdentification?: boolean }
  earlyEngagement?: { completed?: number; weeks?: number }
}

// Mirrors the showEarlyEngagementStage variable set in supervision-package/template.njk
export default (params: object): boolean => {
  const { flags, earlyEngagement } = params as EarlyEngagementParams
  return !!(
    flags?.newEarlyEngagementIdentification && (earlyEngagement?.completed ?? 0) < (earlyEngagement?.weeks ?? 0)
  )
}
