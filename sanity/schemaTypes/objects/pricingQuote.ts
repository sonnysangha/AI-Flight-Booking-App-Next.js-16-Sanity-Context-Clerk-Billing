import {BillIcon} from '@sanity/icons/Bill'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {CABIN_CLASSES, CURRENCY_OPTIONS} from '../shared/options'

export const pricingQuote = defineType({
  name: 'pricingQuote',
  title: 'Locked pricing quote',
  type: 'object',
  icon: BillIcon,
  fields: [
    defineField({
      name: 'tripType',
      title: 'Trip type',
      type: 'string',
      options: {
        list: [
          {title: 'One way', value: 'one-way'},
          {title: 'Round trip', value: 'round-trip'},
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'currency',
      title: 'Currency',
      type: 'string',
      options: {list: CURRENCY_OPTIONS},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'cabinClass',
      title: 'Cabin class',
      type: 'string',
      options: {list: CABIN_CLASSES},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'segments',
      title: 'Canonical segment prices',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'quoteSegment',
          fields: [
            defineField({
              name: 'direction',
              type: 'string',
              options: {
                list: [
                  {title: 'Outbound', value: 'outbound'},
                  {title: 'Inbound', value: 'inbound'},
                ],
              },
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'baseFareMinor',
              type: 'number',
              validation: (rule) => rule.required().integer().min(0),
            }),
            defineField({
              name: 'seatFeeBeforeDiscountMinor',
              type: 'number',
              validation: (rule) => rule.required().integer().min(0),
            }),
            defineField({
              name: 'proDiscountMinor',
              type: 'number',
              validation: (rule) => rule.required().integer().min(0),
            }),
            defineField({
              name: 'seatFeeMinor',
              type: 'number',
              validation: (rule) => rule.required().integer().min(0),
            }),
            defineField({
              name: 'totalMinor',
              type: 'number',
              validation: (rule) => rule.required().integer().min(0),
            }),
          ],
        }),
      ],
      validation: (rule) =>
        rule.required().min(1).max(2).custom((value, context) => {
          const directions = ((value ?? []) as {direction?: string}[]).map(
            (segment) => segment.direction,
          )
          const tripType = (context.parent as {tripType?: string} | undefined)?.tripType
          if (tripType === 'one-way') {
            return directions.length === 1 && directions[0] === 'outbound'
              ? true
              : 'One-way quotes require one outbound price segment.'
          }
          return directions.length === 2 &&
            directions[0] === 'outbound' &&
            directions[1] === 'inbound'
            ? true
            : 'Round-trip quotes require ordered outbound and inbound price segments.'
        }),
    }),
    defineField({
      name: 'outboundBaseFareMinor',
      title: 'Outbound base fare',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'inboundBaseFareMinor',
      title: 'Inbound base fare',
      type: 'number',
      hidden: ({parent}) => parent?.tripType === 'one-way',
      validation: (rule) =>
        rule.integer().min(0).custom((value, context) => {
          const tripType = (context.parent as {tripType?: string} | undefined)?.tripType
          return tripType !== 'round-trip' || typeof value === 'number'
            ? true
            : 'Round-trip quotes require an inbound base fare.'
        }),
    }),
    defineField({
      name: 'baseFareMinor',
      title: 'Combined base fare',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'outboundSeatFeeMinor',
      title: 'Outbound seat fee',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'inboundSeatFeeMinor',
      title: 'Inbound seat fee',
      type: 'number',
      hidden: ({parent}) => parent?.tripType === 'one-way',
      validation: (rule) =>
        rule.integer().min(0).custom((value, context) => {
          const tripType = (context.parent as {tripType?: string} | undefined)?.tripType
          return tripType !== 'round-trip' || typeof value === 'number'
            ? true
            : 'Round-trip quotes require an inbound seat fee.'
        }),
    }),
    defineField({
      name: 'seatFeesBeforeDiscountMinor',
      title: 'Combined seat fees before discount',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'seatFeesMinor',
      title: 'Combined seat fees after discount',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'proDiscountRate',
      title: 'Pro seat discount rate',
      description: 'Decimal rate used by server pricing, for example 0.2 for 20%.',
      type: 'number',
      validation: (rule) => rule.required().min(0).max(1),
    }),
    defineField({
      name: 'proDiscountRatePercent',
      title: 'Pro seat discount (%)',
      type: 'number',
      validation: (rule) => rule.required().min(0).max(100),
    }),
    defineField({
      name: 'proDiscountMinor',
      title: 'Pro discount',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'totalMinor',
      title: 'Final total',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({
      name: 'farePolicyRevision',
      title: 'Fare-policy revision',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'outboundFlightRevision',
      title: 'Outbound flight revision',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'inboundFlightRevision',
      title: 'Inbound flight revision',
      type: 'string',
      hidden: ({parent}) => parent?.tripType === 'one-way',
      validation: (rule) =>
        rule.custom((value, context) => {
          const tripType = (context.parent as {tripType?: string} | undefined)?.tripType
          return tripType !== 'round-trip' || typeof value === 'string'
            ? true
            : 'Round-trip quotes require an inbound flight revision.'
        }),
    }),
    defineField({
      name: 'quotedAt',
      title: 'Quoted at',
      type: 'datetime',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'lockedUntil',
      title: 'Price locked until',
      type: 'datetime',
      validation: (rule) => rule.required(),
    }),
  ],
})
