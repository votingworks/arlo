import { describe, expect, it } from 'vitest'
import React from 'react'
import { render, screen } from '@testing-library/react'
import { Button, Colors } from '@blueprintjs/core'
import {
  Steps,
  StepList,
  StepListItem,
  StepPanel,
  StepActions,
  stepState,
} from './Steps'

describe('Steps', () => {
  it('renders a step list, panel, and actions', () => {
    render(
      <Steps>
        <StepList>
          <StepListItem stepNumber={1} state="complete">
            Log In
          </StepListItem>
          <StepListItem stepNumber={2} state="current">
            Prepare
          </StepListItem>
          <StepListItem stepNumber={3} state="incomplete">
            Audit Ballots
          </StepListItem>
        </StepList>
        <StepPanel>Prepare your ballots</StepPanel>
        <StepActions
          left={<Button>Back</Button>}
          right={<Button>Next</Button>}
        />
      </Steps>
    )

    const logInLabel = screen.getByText('Log In')
    expect(logInLabel).toHaveStyle({ color: Colors.GRAY3 })
    expect(logInLabel.parentElement).not.toHaveAttribute('aria-current')
    const logInCircle = logInLabel.previousElementSibling!
    expect(logInCircle.querySelector("[data-icon='tick']")).toBeInTheDocument()
    expect(logInCircle).toHaveStyle({ backgroundColor: Colors.BLUE3 })
    expect(logInCircle).toHaveStyle({ opacity: 0.7 })

    const prepareLabel = screen.getByText('Prepare')
    expect(prepareLabel).toHaveStyle({ color: Colors.DARK_GRAY1 })
    expect(prepareLabel.parentElement).toBe(
      screen.getByRole('listitem', { current: 'step' })
    )
    const prepareCircle = prepareLabel.previousElementSibling!
    expect(prepareCircle).toHaveTextContent('2')
    expect(prepareCircle).toHaveStyle({ backgroundColor: Colors.BLUE3 })

    const auditLabel = screen.getByText('Audit Ballots')
    expect(auditLabel).toHaveStyle({ color: Colors.GRAY3 })
    expect(auditLabel.parentElement).not.toHaveAttribute('aria-current')
    const auditCircle = auditLabel.previousElementSibling!
    expect(auditCircle).toHaveTextContent('3')
    expect(auditCircle).toHaveStyle({ backgroundColor: Colors.GRAY4 })

    screen.getByText('Prepare your ballots')

    screen.getByRole('button', { name: 'Back' })
    screen.getByRole('button', { name: 'Next' })
  })

  it('has a stepState helper to determine step state in the common case', () => {
    const currentStepNumber = 2
    expect(stepState(1, currentStepNumber)).toBe('complete')
    expect(stepState(2, currentStepNumber)).toBe('current')
    expect(stepState(3, currentStepNumber)).toBe('incomplete')
  })
})
