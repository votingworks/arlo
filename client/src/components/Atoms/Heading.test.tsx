import { expect, test } from 'vitest'
import React from 'react'
import { render, screen } from '@testing-library/react'

import Heading from './Heading'

test('Heading renders the tag for its level at that level’s size', () => {
  render(<Heading level={3}>Prepare Ballots</Heading>)
  const heading = screen.getByRole('heading', {
    name: 'Prepare Ballots',
    level: 3,
  })
  expect(heading).toHaveClass('bp3-heading')
  expect(heading).not.toHaveAttribute('style')
})

test('Heading can take its size from a different level', () => {
  render(
    <Heading level={3} size={5}>
      Print Stack Labels
    </Heading>
  )
  const heading = screen.getByRole('heading', {
    name: 'Print Stack Labels',
    level: 3,
  })
  expect(heading).toHaveStyle({ fontSize: '16px', lineHeight: '19px' })
})

test('Heading passes through other props', () => {
  render(
    <Heading
      level={2}
      size={4}
      className="custom"
      style={{ margin: 0, lineHeight: '30px' }}
      id="enter-tallies"
    >
      Enter Tallies
    </Heading>
  )
  const heading = screen.getByRole('heading', {
    name: 'Enter Tallies',
    level: 2,
  })
  expect(heading).toHaveAttribute('id', 'enter-tallies')
  expect(heading).toHaveClass('bp3-heading', 'custom')
  expect(heading).toHaveStyle({
    fontSize: '18px',
    lineHeight: '30px',
    margin: '0px',
  })
})
