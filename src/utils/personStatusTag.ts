import type Logger from 'bunyan'
import { hasRestrictedCustodyStatus } from './hasRestrictedCustodyStatus'
import { isRecalled } from './isRecalled'
import { isUnlawfullyAtLarge } from './isUnlawfullyAtLarge'
import { Prisoner } from '../types/Prisoner'
import {
  FrontendSentence,
  SupervisionPackageFrontendContextResponse as SupervisionPackage,
} from '../types/SupervisionPackage'

export interface PersonStatusDetails {
  dateOfDeath?: string
  prisonName?: string
}

export const PERSON_STATUS_TAGS = {
  DECEASED: 'Deceased',
  IN_CUSTODY: 'In custody',
  RECALLED: 'Recalled',
  RECALLED_IN_CUSTODY: 'In custody - recalled',
  UNLAWFULLY_AT_LARGE: 'Unlawfully at large',
  RECALLED_UNLAWFULLY_AT_LARGE: 'Recalled - Unlawfully at large',
  IN_BREACH: 'In breach',
} as const

export async function getStatusTag(
  personalDetails: PersonStatusDetails | null | undefined,
  supervisionPackage: SupervisionPackage | null | undefined,
  prisoner?: Prisoner | null,
  logger?: Logger | Console,
): Promise<string | undefined> {
  if (personalDetails?.dateOfDeath !== undefined) {
    return PERSON_STATUS_TAGS.DECEASED
  }

  const statusTagForPersonInCustody = await getStatusTagForPersonInCustody(prisoner, logger)

  if (statusTagForPersonInCustody !== undefined) {
    return statusTagForPersonInCustody
  }
  // determine from community sentence
  if (supervisionPackage?.outcome === 'success') {
    // There will always be one active primary sentence
    const activePrimarySentence = supervisionPackage?.context?.sentences?.find(sentence => sentence.isPrimarySentence)
    return extractStatusFromPrimarySentence(activePrimarySentence)
  }
  return undefined
}

function extractStatusFromPrimarySentence(activePrimarySentence: FrontendSentence | undefined): string | undefined {
  if (!activePrimarySentence) {
    return undefined
  }

  if (isUnlawfullyAtLarge(activePrimarySentence)) {
    if (isRecalled(activePrimarySentence)) {
      return PERSON_STATUS_TAGS.RECALLED_UNLAWFULLY_AT_LARGE
    }
    return PERSON_STATUS_TAGS.UNLAWFULLY_AT_LARGE
  }

  if (activePrimarySentence.inBreach) {
    return PERSON_STATUS_TAGS.IN_BREACH
  }

  if (isRecalled(activePrimarySentence)) {
    return PERSON_STATUS_TAGS.RECALLED
  }

  if (hasRestrictedCustodyStatus(activePrimarySentence)) {
    return PERSON_STATUS_TAGS.IN_CUSTODY
  }
  return undefined
}

export async function getStatusTagForPersonInCustody(
  prisoner?: Prisoner | null,
  logger?: Logger | Console,
): Promise<string | undefined> {
  if (prisoner?.legalStatus === 'DEAD') {
    return PERSON_STATUS_TAGS.DECEASED
  }

  // Ghost - holding/dumping ground for erroneous records. Person is not in prison care - let the community logic handle the status
  if (prisoner?.prisonName === 'Ghost Holding Establishment') {
    logger?.warn('Person is in Ghost Holding Establishment prisonerNumber: ', prisoner.prisonerNumber)
    return undefined
  }

  // Person is not in prison care - let the community logic handle the status
  if (prisoner?.status?.includes('INACTIVE') || prisoner?.inOutStatus === 'OUT') {
    return undefined
  }

  if (prisoner?.lastMovementReasonCode === 'UAL') {
    return prisoner?.recall ? PERSON_STATUS_TAGS.RECALLED_UNLAWFULLY_AT_LARGE : PERSON_STATUS_TAGS.UNLAWFULLY_AT_LARGE
  }

  if (prisoner?.status === 'ACTIVE IN' || prisoner?.status === 'ACTIVE OUT') {
    return prisoner?.recall ? PERSON_STATUS_TAGS.RECALLED_IN_CUSTODY : PERSON_STATUS_TAGS.IN_CUSTODY
  }

  if (prisoner?.recall) {
    return PERSON_STATUS_TAGS.RECALLED
  }

  return undefined
}
