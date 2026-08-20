import {LaunchIcon} from '@sanity/icons/Launch'
import {useToast} from '@sanity/ui'
import {useState} from 'react'
import {
  type DocumentActionComponent,
  type DocumentActionProps,
  type SanityDocument,
  useClient,
} from 'sanity'
import {
  prepareFlightOpening,
  type AircraftTemplateInput,
  type FarePolicyInput,
  type FlightDraft,
} from './openFlightForSaleLogic'

type FlightVersions = {
  draft: (FlightDraft & SanityDocument) | null
  published: (FlightDraft & SanityDocument) | null
}

const AIRCRAFT_QUERY = `*[_id == $aircraftId && _type == "aircraftTemplate"][0]{
  _id,
  layoutStatus,
  layoutVersion,
  cabinSections[]{
    order,
    cabinClass,
    rowStart,
    rowEnd,
    configuration,
    seats[]{
      _key,
      _type,
      seatCode,
      cabinClass,
      row,
      column,
      position,
      product,
      accessible,
      blocked
    }
  }
}`

const FARE_POLICY_QUERY = `*[_id == $farePolicyId && _type == "farePolicy"][0]{
  _id,
  revision,
  currency,
  active,
  seatFeeRules[]{cabinClass, position, product, feeMinor}
}`

function publishedFlightDocument(
  source: FlightDraft & SanityDocument,
  flightId: string,
  flightPatch: Awaited<ReturnType<typeof prepareFlightOpening>>['flightPatch'],
) {
  const {_id, _rev, _createdAt, _updatedAt, ...content} = source
  return {...content, ...flightPatch, _id: flightId, _type: 'flight'}
}

export const OpenFlightForSaleAction: DocumentActionComponent = (props: DocumentActionProps) => {
  const client = useClient({apiVersion: '2026-08-01'}).withConfig({perspective: 'raw'})
  const toast = useToast()
  const [isOpening, setIsOpening] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const source = (props.draft ?? props.published) as (FlightDraft & SanityDocument) | null

  if (props.type !== 'flight' || source?.openedForSaleAt) return null

  const flightId = props.id.replace(/^drafts\./, '')
  const hasRequiredReferences = Boolean(source?.aircraft?._ref && source?.farePolicy?._ref)
  const invalidDirectOpen = source?.salesStatus === 'open' && !source.openedForSaleAt

  const openFlight = async () => {
    setIsOpening(true)
    try {
      const draftId = `drafts.${flightId}`
      const versions = await client.fetch<FlightVersions>(
        `{
          "draft": *[_id == $draftId && _type == "flight"][0],
          "published": *[_id == $flightId && _type == "flight"][0]
        }`,
        {draftId, flightId},
      )
      if (versions.draft?.openedForSaleAt || versions.published?.openedForSaleAt) {
        throw new Error('This flight has already been opened for sale.')
      }
      const current = versions.draft ?? versions.published
      if (!current) throw new Error('The flight no longer exists.')
      const aircraftId = current.aircraft?._ref
      const farePolicyId = current.farePolicy?._ref
      if (!aircraftId || !farePolicyId) {
        throw new Error('Select an aircraft template and fare policy before opening sales.')
      }

      const [aircraft, farePolicy, existingSeatStates] = await Promise.all([
        client.fetch<AircraftTemplateInput | null>(AIRCRAFT_QUERY, {aircraftId}),
        client.fetch<FarePolicyInput | null>(FARE_POLICY_QUERY, {farePolicyId}),
        client.fetch<number>(`count(*[_type == "seatState" && flightId == $flightId])`, {flightId}),
      ])
      if (!aircraft) throw new Error('The selected aircraft template was not found.')
      if (!farePolicy) throw new Error('The selected fare policy was not found.')
      if (existingSeatStates !== 0) {
        throw new Error(
          `Opening refused because ${existingSeatStates} seat-state documents already exist for this flight.`,
        )
      }

      const openedAt = new Date().toISOString()
      const prepared = await prepareFlightOpening({
        flight: current,
        aircraft,
        farePolicy,
        openedAt,
      })

      let transaction = client.transaction()
      if (versions.draft) {
        transaction = transaction.patch(
          client
            .patch(versions.draft._id)
            .ifRevisionId(versions.draft._rev)
            .set({_openForSaleGuard: openedAt}),
        )
      }
      if (versions.published && versions.draft) {
        transaction = transaction.patch(
          client
            .patch(versions.published._id)
            .ifRevisionId(versions.published._rev)
            .set({_openForSaleGuard: openedAt}),
        )
      }

      if (versions.draft) {
        transaction = transaction
          .createOrReplace(publishedFlightDocument(versions.draft, flightId, prepared.flightPatch))
          .delete(versions.draft._id)
      } else {
        transaction = transaction.patch(
          client.patch(flightId).ifRevisionId(versions.published!._rev).set(prepared.flightPatch),
        )
      }
      await transaction.commit({visibility: 'sync'})
      toast.push({
        status: 'success',
        title: 'Flight opened for sale',
        description:
          'The immutable 136-seat aircraft snapshot is ready. Seat claims will be created only when travelers hold seats.',
      })
      props.onComplete()
    } catch (error) {
      toast.push({
        status: 'error',
        title: 'Could not open flight',
        description:
          error instanceof Error ? error.message : 'Unknown inventory initialization error.',
      })
    } finally {
      setIsOpening(false)
    }
  }

  return {
    label: isOpening ? 'Opening flight…' : 'Open for sale',
    icon: LaunchIcon,
    tone: 'positive',
    disabled: isOpening || !source || !hasRequiredReferences || invalidDirectOpen,
    title: invalidDirectOpen
      ? 'Reset sales status to Draft, then use this action.'
      : !hasRequiredReferences
        ? 'Select an aircraft and fare policy first.'
        : 'Snapshot the aircraft and publish its sparse-claim inventory baseline.',
    onHandle: () => setShowConfirmation(true),
    dialog: showConfirmation
      ? {
          type: 'confirm',
          tone: 'positive',
          title: 'Open this flight for sale?',
          message:
            'This locks and publishes the full 136-seat layout in one transaction. It does not pre-create seat-state documents; sparse claims are created only for real holds and bookings. The layout cannot be changed afterward.',
          onConfirm: () => {
            setShowConfirmation(false)
            void openFlight()
          },
          onCancel: () => setShowConfirmation(false),
        }
      : undefined,
  }
}
