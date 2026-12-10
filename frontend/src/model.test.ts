import { describe, expect, it } from 'vitest'
import { remainingLabel, validateTitle } from './model'

describe('validateTitle', () => {
  it('trims a usable title', () => {
    expect(validateTitle('  Buy milk  ')).toEqual({ ok: true, title: 'Buy milk' })
  })

  it('accepts a title at the 200 character limit', () => {
    const title = 'a'.repeat(200)
    expect(validateTitle(title)).toEqual({ ok: true, title })
  })

  it('rejects an empty or whitespace-only title', () => {
    expect(validateTitle('')).toEqual({ ok: false, message: 'Title is required.' })
    expect(validateTitle('   ')).toEqual({ ok: false, message: 'Title is required.' })
    expect(validateTitle('\t\n')).toEqual({ ok: false, message: 'Title is required.' })
  })

  it('rejects more than 200 characters, including surrounding spaces', () => {
    expect(validateTitle('a'.repeat(201))).toEqual({
      ok: false,
      message: 'Title must be 200 characters or fewer.',
    })
    expect(validateTitle(` ${'a'.repeat(200)}`)).toEqual({
      ok: false,
      message: 'Title must be 200 characters or fewer.',
    })
  })
})

describe('remainingLabel', () => {
  it('pluralizes the remaining count', () => {
    expect(remainingLabel(0)).toBe('0 items left')
    expect(remainingLabel(1)).toBe('1 item left')
    expect(remainingLabel(4)).toBe('4 items left')
  })
})
