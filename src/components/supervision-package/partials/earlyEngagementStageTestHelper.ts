import { getPrimarySentence } from '../../../utils/getPrimarySentence'
import { hasRestrictedCustodyStatus } from '../../../utils/hasRestrictedCustodyStatus'
import { isUnlawfullyAtLarge } from '../../../utils/isUnlawfullyAtLarge'

type EarlyEngagementParams = {
  flags?: { newEarlyEngagementIdentification?: boolean }
  earlyEngagement?: { completed: number; weeks: number }
  currentPhase?: { phase?: { code?: string } }
  context?: {
    preventConcerns?: boolean
    offenderPersonalDisorderPathway?: boolean
    integratedOffenderManagementRedRated?: boolean
    sentences?: Parameters<typeof getPrimarySentence>[0]
  }
}

// Mirrors the showEarlyEngagementStage variable set in supervision-package/template.njk
export default (params: object): boolean => {
  const { flags, earlyEngagement, currentPhase, context } = params as EarlyEngagementParams
  const sentence = getPrimarySentence(context?.sentences) || undefined
  const phaseCode = currentPhase?.phase?.code?.toUpperCase()
  const hasOverridingStatus =
    context?.preventConcerns ||
    context?.offenderPersonalDisorderPathway ||
    context?.integratedOffenderManagementRedRated ||
    isUnlawfullyAtLarge(sentence) ||
    hasRestrictedCustodyStatus(sentence) ||
    phaseCode === 'SPNS'
  return !!(
    flags?.newEarlyEngagementIdentification &&
    earlyEngagement &&
    earlyEngagement.completed < earlyEngagement.weeks &&
    !hasOverridingStatus
  )
}
