import {StackIcon} from '@sanity/icons/Stack'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {CABIN_CLASSES, cabinTitle} from '../shared/options'

export const cabinProduct = defineType({
  name: 'cabinProduct',
  title: 'Cabin product',
  type: 'document',
  icon: StackIcon,
  fields: [
    defineField({
      name: 'cabinClass',
      title: 'Cabin class',
      type: 'string',
      options: {list: CABIN_CLASSES, layout: 'radio'},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'name',
      title: 'Display name',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'description',
      title: 'Description',
      type: 'text',
      rows: 4,
      validation: (rule) => rule.required().max(500),
    }),
    defineField({
      name: 'amenities',
      title: 'Amenities',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      validation: (rule) => rule.required().min(1).unique(),
    }),
    defineField({
      name: 'baggageCopy',
      title: 'Baggage allowance',
      type: 'text',
      rows: 2,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'visualTheme',
      title: 'Visual theme token',
      type: 'string',
      description: 'Semantic token mapped to an accessible color treatment by each frontend.',
      options: {list: CABIN_CLASSES, layout: 'radio'},
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: {name: 'name', cabinClass: 'cabinClass', baggageCopy: 'baggageCopy'},
    prepare({name, cabinClass, baggageCopy}) {
      return {
        title: name || cabinTitle(cabinClass),
        subtitle: `${cabinTitle(cabinClass)} · ${baggageCopy || 'No baggage copy'}`,
      }
    },
  },
})
