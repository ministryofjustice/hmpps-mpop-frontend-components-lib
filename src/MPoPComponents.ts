import { pipeline } from 'node:stream/promises'
import { RestClient } from '@ministryofjustice/hmpps-rest-client'
import type { AuthOptions } from '@ministryofjustice/hmpps-rest-client'
import type { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import type Logger from 'bunyan'

import type { MPoPComponentsConfig } from './types/MPoPComponentsConfig'
import type { LatestTierApiResponse, LatestTierResponse, TierTag } from './types/TierCalculation'
import { SuppressingRestClient } from './SuppressingRestClient'
import type { PersonalDetailsSummary, PersonalDetailsResponse } from './types/PersonalDetails'
import type {
  SupervisionPackageResponse,
  SupervisionPackageFrontendContextResponse,
  SupervisionPackageFrontendContextSuccess,
  CurrentPhase,
  ApiError,
} from './types/SupervisionPackage'
import { yearsSince } from './utils/yearsSince'
import { PersonSchedule, PersonScheduleResponse } from './types/PersonSchedule'
import { UserAlertsCount, UserAlertsCountResponse } from './types/UserAlertsCount'
import type { PersonRiskFlags, PersonRiskFlagsResponse } from './types/RiskFlag'
import type { ProfessionalContact, ProfessionalContactResponse } from './types/ProfessionalContact'
import type { Prisoner, PrisonerResponse } from './types/Prisoner'
import type {
  CheckInPhotoUrlResponse,
  PersonHeaderPhoto,
  PersonHeaderPhotoOptions,
  PersonPhotoAvailability,
  PersonPhotoHttpResponse,
  PersonPhotoResponse,
} from './types/PersonPhoto'
import type {
  PersonHeaderStatus,
  PersonHeaderStatusOptions,
  SupervisionPackageContext,
} from './types/PersonHeaderStatus'
import { toPersonPhotoSrc } from './utils/toPersonPhotoSrc'
import { personPhotoHref } from './utils/personPhotoHref'
import { getStatusTag } from './utils/personStatusTag'

export const tierTags: Record<string, TierTag> = {
  missing: { text: 'Missing', color: 'red' },
  provisional: { text: 'Provisional', color: 'orange' },
  unavailable: { text: 'Unavailable', color: 'grey' },
  none: { text: null, color: null },
}

const isApiError = (value: unknown): value is ApiError => {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.timestamp === 'string' &&
    typeof candidate.status === 'number' &&
    typeof candidate.error === 'string' &&
    typeof candidate.path === 'string'
  )
}

export default class MPoPComponents {
  private readonly tierApiRestClient: SuppressingRestClient

  private readonly masApiRestClient: SuppressingRestClient

  private readonly supervisionPackageApiRestClient: SuppressingRestClient

  private readonly prisonerSearchApiRestClient: SuppressingRestClient

  private readonly personRecordApiRestClient: SuppressingRestClient

  private readonly eSupervisionApiRestClient: SuppressingRestClient

  private readonly logger: Logger | Console

  constructor(
    authenticationClient: AuthenticationClient,
    config: MPoPComponentsConfig,
    logger: Logger | Console = console,
  ) {
    this.logger = logger

    this.tierApiRestClient = new SuppressingRestClient(
      new RestClient('Tier API', config, logger, authenticationClient),
      logger,
    )

    this.masApiRestClient = new SuppressingRestClient(
      new RestClient('MAS API', config.masApiConfig ?? config, logger, authenticationClient),
      logger,
    )

    this.supervisionPackageApiRestClient = new SuppressingRestClient(
      new RestClient(
        'Supervision Package API',
        config.supervisionPackageApiConfig ?? config,
        logger,
        authenticationClient,
      ),
      logger,
    )

    this.prisonerSearchApiRestClient = new SuppressingRestClient(
      new RestClient('Prisoner Search API', config.prisonerSearchApiConfig ?? config, logger, authenticationClient),
      logger,
    )

    this.personRecordApiRestClient = new SuppressingRestClient(
      new RestClient('Person Record API', config.personRecordApiConfig ?? config, logger, authenticationClient),
      logger,
    )

    this.eSupervisionApiRestClient = new SuppressingRestClient(
      new RestClient('eSupervision API', config.eSupervisionApiConfig ?? config, logger, authenticationClient),
      logger,
    )
  }

  async getTierDetails(authOptions: AuthOptions | string, crn: string): Promise<LatestTierResponse> {
    let error: Error | null = null
    let tierDetails: LatestTierResponse

    try {
      const calculation = await this.tierApiRestClient.get<LatestTierApiResponse>(`/v3/crn/${crn}/tier`, authOptions)
      if (!calculation) {
        tierDetails = {
          calculation: {
            tierScore: '',
            calculationId: '',
            calculationDate: '',
            changeReason: '',
            provisional: false,
            tag: { ...tierTags.unavailable },
          },
          httpStatus: 404,
        }
      } else {
        let tag: TierTag
        if (calculation.tierScore === 'MISSING') {
          tag = { ...tierTags.missing }
        } else if (calculation.tierScore && calculation.provisional) {
          tag = { ...tierTags.provisional }
        } else {
          tag = { ...tierTags.none }
        }

        tierDetails = {
          calculation: { ...calculation, tag },
          httpStatus: 200,
        }
      }
    } catch (err) {
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus

      tierDetails = {
        calculation: {
          tierScore: '',
          calculationId: '',
          calculationDate: '',
          changeReason: '',
          provisional: false,
          tag: { ...tierTags.unavailable },
        },
        httpStatus: responseStatus ?? 500,
      }
    }

    return {
      ...tierDetails,
      error,
    }
  }

  async getPersonalDetails(authOptions: AuthOptions | string, crn: string): Promise<PersonalDetailsResponse> {
    let error: Error | null = null
    let personalDetailsResponse: PersonalDetailsResponse

    try {
      const response = await this.masApiRestClient.get<PersonalDetailsSummary>(
        `/personal-details/${crn}/summary`,
        authOptions,
      )
      if (!response) {
        personalDetailsResponse = {
          personalDetails: null,
          httpStatus: 404,
        }
      } else {
        personalDetailsResponse = {
          personalDetails: { ...response, age: yearsSince(response.dateOfBirth) },
          httpStatus: 200,
        }
      }
    } catch (err) {
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus

      personalDetailsResponse = {
        personalDetails: null,
        httpStatus: responseStatus ?? 500,
      }
    }

    return {
      ...personalDetailsResponse,
      error,
    }
  }

  async getUserAlertsCount(authOptions: AuthOptions | string): Promise<UserAlertsCountResponse> {
    let error: Error | null = null
    let userAlertsCountResponse: UserAlertsCountResponse
    try {
      const response = await this.masApiRestClient.get<UserAlertsCount>(`/alerts/count`, authOptions)
      if (response && 'count' in response && response.count !== undefined && response.count !== null) {
        userAlertsCountResponse = {
          userAlertsCount: response.count < 100 ? response.count.toString() : '99+',
          httpStatus: 200,
        }
      } else {
        userAlertsCountResponse = {
          userAlertsCount: null,
          httpStatus: 404,
        }
      }
    } catch (err) {
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus

      userAlertsCountResponse = {
        userAlertsCount: null,
        httpStatus: responseStatus ?? 500,
      }
    }
    return {
      ...userAlertsCountResponse,
      error,
    }
  }

  async getSupervisionPackage(authOptions: AuthOptions | string, crn: string): Promise<SupervisionPackageResponse> {
    let error: Error | null = null
    let supervisionPackageResponse: SupervisionPackageResponse

    try {
      const response = await this.supervisionPackageApiRestClient.get<CurrentPhase>(
        `/case/${crn}/current-phase`,
        authOptions,
      )

      if (!response) {
        supervisionPackageResponse = {
          supervisionPackage: null,
          httpStatus: 404,
        }
      } else {
        supervisionPackageResponse = {
          supervisionPackage: response,
          httpStatus: 200,
        }
      }
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      supervisionPackageResponse = {
        supervisionPackage: null,
        httpStatus: responseStatus ?? 500,
      }
    }

    return {
      ...supervisionPackageResponse,
      error,
    }
  }

  async getPersonSchedule(
    authOptions: AuthOptions | string,
    crn: string,
    type: 'upcoming' | 'previous' = 'upcoming',
    page: string = '0',
    size: string = '1',
    sortBy: string = '&sortBy=date&ascending=true',
  ): Promise<PersonScheduleResponse> {
    let error: Error | null = null
    let personScheduleResponse: PersonScheduleResponse

    try {
      const queryParameters = `?${new URLSearchParams({ size, page }).toString()}${sortBy ?? ''}`
      const response = await this.masApiRestClient.get<PersonSchedule>(
        `/schedule/${crn}/${type}${queryParameters}`,
        authOptions,
      )
      if (!response) {
        personScheduleResponse = {
          personSchedule: null,
          httpStatus: 404,
        }
      } else {
        personScheduleResponse = {
          personSchedule: response,
          httpStatus: 200,
        }
      }
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      personScheduleResponse = {
        personSchedule: null,
        httpStatus: responseStatus ?? 500,
      }
    }

    return {
      ...personScheduleResponse,
      error,
    }
  }

  async getPersonRiskFlags(authOptions: AuthOptions | string, crn: string): Promise<PersonRiskFlagsResponse> {
    let error: Error | null = null
    let personRiskFlagsResponse: PersonRiskFlagsResponse

    try {
      const response = await this.masApiRestClient.get<PersonRiskFlags>(`/risk-flags/${crn}`, authOptions)
      if (!response) {
        personRiskFlagsResponse = {
          personRiskFlags: null,
          httpStatus: 404,
        }
      } else {
        personRiskFlagsResponse = {
          personRiskFlags: response,
          httpStatus: 200,
        }
      }
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      personRiskFlagsResponse = {
        personRiskFlags: null,
        httpStatus: responseStatus ?? 500,
      }
    }

    return {
      ...personRiskFlagsResponse,
      error,
    }
  }

  async getContacts(authOptions: AuthOptions | string, crn: string): Promise<ProfessionalContactResponse> {
    let error: Error | null = null
    let professionalContactResponse: ProfessionalContactResponse

    try {
      const response = await this.masApiRestClient.get<ProfessionalContact>(`/sentence/${crn}/contacts`, authOptions)
      if (!response) {
        professionalContactResponse = {
          professionalContact: null,
          httpStatus: 404,
        }
      } else {
        professionalContactResponse = {
          professionalContact: response,
          httpStatus: 200,
        }
      }
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      professionalContactResponse = {
        professionalContact: null,
        httpStatus: responseStatus ?? 500,
      }
    }

    return {
      ...professionalContactResponse,
      error,
    }
  }

  async getPrisonerDetails(authOptions: AuthOptions | string, nomsNumber: string): Promise<PrisonerResponse> {
    let error: Error | null = null
    let prisonerResponse: PrisonerResponse

    try {
      const response = await this.prisonerSearchApiRestClient.get<Prisoner>(`/prisoner/${nomsNumber}`, authOptions)
      if (!response) {
        prisonerResponse = {
          prisoner: null,
          httpStatus: 404,
        }
      } else {
        prisonerResponse = {
          prisoner: response,
          httpStatus: 200,
        }
      }
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      error = err instanceof Error ? err : new Error('500 Internal Server Error')
      prisonerResponse = {
        prisoner: null,
        httpStatus: responseStatus ?? 500,
      }
    }

    return {
      ...prisonerResponse,
      error,
    }
  }

  async getPersonPhoto(authOptions: AuthOptions | string, nomsNumber: string): Promise<PersonPhotoResponse> {
    try {
      const photo = await this.personRecordApiRestClient.stream(
        `/person/prison/${encodeURIComponent(nomsNumber)}/image`,
        authOptions,
      )
      return { photo, httpStatus: photo ? 200 : 404, error: null }
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      if (responseStatus === 403) {
        return { photo: null, httpStatus: 403, error: null }
      }
      return {
        photo: null,
        httpStatus: responseStatus ?? 500,
        error: err instanceof Error ? err : new Error('500 Internal Server Error'),
      }
    }
  }

  async hasPersonPhoto(authOptions: AuthOptions | string, nomsNumber: string): Promise<PersonPhotoAvailability> {
    const { photo, httpStatus, error } = await this.getPersonPhoto(authOptions, nomsNumber)
    photo?.destroy()
    return { hasPhoto: photo !== null, httpStatus, error }
  }

  async getCheckInPhotoUrl(authOptions: AuthOptions | string, crn: string): Promise<CheckInPhotoUrlResponse> {
    try {
      const response = await this.eSupervisionApiRestClient.get<{ photoUrl?: string }>(
        `/v2/offenders/crn/${crn}`,
        authOptions,
      )
      return { photoUrl: response?.photoUrl || null, httpStatus: response ? 200 : 404, error: null }
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      return {
        photoUrl: null,
        httpStatus: responseStatus ?? 500,
        error: err instanceof Error ? err : new Error('500 Internal Server Error'),
      }
    }
  }

  async getPersonHeaderPhoto(
    authOptions: AuthOptions | string,
    {
      crn,
      noms,
      prisonPhotoHref = personPhotoHref,
      includeCheckInPhoto = true,
      checkInPhoto: knownCheckInPhoto,
      hasPrisonPhoto: knownHasPrisonPhoto,
    }: PersonHeaderPhotoOptions,
  ): Promise<PersonHeaderPhoto> {
    let checkInPhoto = knownCheckInPhoto
    if (includeCheckInPhoto && !checkInPhoto) {
      const { photoUrl, error } = await this.getCheckInPhotoUrl(authOptions, crn)
      if (error) {
        this.logger.error(error, `Failed to get the online check-in photo for CRN ${crn}`)
      }
      checkInPhoto = { photoUrl, failed: Boolean(error) }
    }

    let hasPrisonPhoto: boolean | undefined
    let prisonPhotoFailed = false
    if (!checkInPhoto?.photoUrl && noms && knownHasPrisonPhoto === undefined) {
      const { hasPhoto, error } = await this.hasPersonPhoto(authOptions, noms)
      prisonPhotoFailed = Boolean(error)
      hasPrisonPhoto = prisonPhotoFailed ? undefined : hasPhoto
    }

    const photo = toPersonPhotoSrc({
      checkInPhotoUrl: checkInPhoto?.photoUrl,
      noms,
      hasPrisonPhoto: hasPrisonPhoto ?? knownHasPrisonPhoto,
      prisonPhotoHref,
    })

    return {
      photo,
      photoUnavailable: !photo && (Boolean(checkInPhoto?.failed) || prisonPhotoFailed),
      checkInPhoto,
      hasPrisonPhoto,
    }
  }

  async sendPersonPhoto(
    authOptions: AuthOptions | string,
    nomsNumber: string,
    res: PersonPhotoHttpResponse,
  ): Promise<void> {
    const { photo } = await this.getPersonPhoto(authOptions, nomsNumber)
    if (!photo) {
      res.sendStatus(404)
      return
    }
    res.set('Cache-Control', 'private, max-age=86400')
    res.removeHeader('pragma')
    res.type('image/jpeg')
    await pipeline(photo, res)
  }

  async getPersonHeaderStatus(
    authOptions: AuthOptions | string,
    { personalDetails, supervisionPackage, supervisionPackageUnavailable = false }: PersonHeaderStatusOptions,
  ): Promise<PersonHeaderStatus> {
    let prisoner: Prisoner | undefined
    let prisonerUnavailable = false
    if (personalDetails.noms) {
      const response = await this.getPrisonerDetails(authOptions, personalDetails.noms)
      if (response.error) {
        this.logger.error(
          `Failed to get prisoner details for NOMS number: ${personalDetails.noms} CRN: ${personalDetails.crn}`,
          response.error,
        )
      }
      prisoner = response.prisoner ?? undefined
      prisonerUnavailable = Boolean(response.error)
    }

    const personStatusTag = await getStatusTag(personalDetails, supervisionPackage, prisoner, this.logger)

    return {
      personStatusTag,
      statusUnavailable: !personStatusTag && supervisionPackageUnavailable,
      prisoner,
      prisonerUnavailable,
    }
  }

  async getSupervisionPackageContext(
    authOptions: AuthOptions | string,
    crn: string,
  ): Promise<SupervisionPackageContext> {
    try {
      const supervisionPackage = await this.getSupervisionPackageFrontendContext(authOptions, crn)
      return { supervisionPackage, unavailable: supervisionPackage?.outcome === 'error' }
    } catch (err) {
      this.logger.error(err, `Failed to get the supervision package for CRN ${crn}`)
      return { supervisionPackage: null, unavailable: true }
    }
  }

  async getSupervisionPackageFrontendContext(
    authOptions: AuthOptions | string,
    crn: string,
  ): Promise<SupervisionPackageFrontendContextResponse | null> {
    try {
      // SuppressingRestClient resolves 404s to null rather than throwing, so a missing context is not an error
      const response = await this.supervisionPackageApiRestClient.get<
        Omit<SupervisionPackageFrontendContextSuccess, 'outcome'>
      >(`/frontend-context/${crn}`, authOptions)

      return response ? { ...response, outcome: 'success' } : null
    } catch (err) {
      const responseStatus = (err as { responseStatus?: number } | null)?.responseStatus
      const error = err instanceof Error ? err : new Error('500 Internal Server Error')

      if (responseStatus === 503) {
        this.logger.error(`Supervision Package API unavailable (503) for crn ${crn}`)
        throw error
      }

      if (responseStatus === 500) {
        this.logger.error(`Supervision Package API internal error (500) for crn ${crn}`)
        // The API's 500 response body is already in the declared ApiError shape - tag it with the discriminator
        const apiError = (err as { data?: unknown }).data
        if (!isApiError(apiError) || apiError.status !== 500) {
          throw error
        }
        return { ...apiError, outcome: 'error' }
      }

      throw error
    }
  }
}
