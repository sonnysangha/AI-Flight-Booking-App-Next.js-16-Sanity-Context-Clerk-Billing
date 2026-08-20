import {BillIcon} from '@sanity/icons/Bill'
import {defineField, defineType} from 'sanity'
import {CABIN_CLASSES, SEAT_POSITIONS, SEAT_PRODUCTS, cabinTitle} from '../shared/options'

export const seatFeeRule = defineType({
  name: 'seatFeeRule',
  title: 'Seat fee rule',
  type: 'object',
  icon: BillIcon,
  fields: [
    defineField({
      name: 'cabinClass',
      title: 'Cabin class',
      type: 'string',
      options: {list: CABIN_CLASSES},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'position',
      title: 'Position',
      type: 'string',
      options: {list: SEAT_POSITIONS},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'product',
      title: 'Seat product',
      type: 'string',
      options: {list: SEAT_PRODUCTS},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'feeMinor',
      title: 'Fee (minor units)',
      description: 'Whole US cents charged on top of the cabin fare.',
      type: 'number',
      validation: (rule) => rule.required().integer().min(0),
    }),
    defineField({name: 'label', title: 'Traveler-facing label', type: 'string'}),
  ],
  preview: {
    select: {
      cabinClass: 'cabinClass',
      position: 'position',
      product: 'product',
      feeMinor: 'feeMinor',
    },
    prepare({cabinClass, position, product, feeMinor}) {
      return {
        title: `${cabinTitle(cabinClass)} · ${position || 'position unset'}`,
        subtitle: `${product || 'product unset'} · $${((feeMinor ?? 0) / 100).toFixed(0)}`,
      }
    },
  },
})
