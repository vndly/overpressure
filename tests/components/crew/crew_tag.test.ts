import {describe, it, expect} from 'vitest'
import {mount} from '@vue/test-utils'
import CrewTag from '@/components/crew/crew_tag.vue'

/**
 * Mounts a plate.
 * @param member The crew member.
 * @param name Their name.
 * @param options Whether it is short and whether they are walking.
 * @param options.short Whether it shows the initial alone.
 * @param options.walking Whether they are on their way.
 */
function mountTag(member: number, name: string, options: {short?: boolean,
  walking?: boolean} = {}) {
  return mount(CrewTag, {
    props: {
      member: member,
      name: name,
      ...options,
    },
  })
}

describe('CrewTag', () => {
  it('should read the crewmate\'s name, or their initial alone where room is short', () => {
    expect(mountTag(1, 'Ana').text()).toBe('Ana')
    expect(mountTag(1, 'Ana', {
      short: true,
    }).text()).toBe('A')
    expect(mountTag(1, 'Émile', {
      short: true,
    }).text()).toBe('É')
  })

  it.each([
    [
      0,
      'blue',
    ],
    [
      1,
      'green',
    ],
    [
      2,
      'violet',
    ],
    [
      3,
      'orange',
    ],
  ])('should stripe crew member %i in the %s wire\'s colour', (member, wire) => {
    expect(mountTag(member, 'Ana').attributes('style')).toContain(`--crew-color: var(--color-wire-${wire})`)
  })

  it('should dash the plate while the crewmate is on their way', () => {
    expect(mountTag(1, 'Ana').classes('is-walking')).toBe(false)
    expect(mountTag(1, 'Ana', {
      walking: true,
    }).classes('is-walking')).toBe(true)
  })
})
