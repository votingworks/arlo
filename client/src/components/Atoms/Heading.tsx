import React, { forwardRef } from 'react'
import classnames from 'classnames'
import styled from 'styled-components'
import { Classes } from '@blueprintjs/core'

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

const BLUEPRINT_HEADING_SIZES: Record<
  HeadingLevel,
  { fontSize: string; lineHeight: string }
> = {
  1: { fontSize: '36px', lineHeight: '40px' },
  2: { fontSize: '28px', lineHeight: '32px' },
  3: { fontSize: '22px', lineHeight: '25px' },
  4: { fontSize: '18px', lineHeight: '21px' },
  5: { fontSize: '16px', lineHeight: '19px' },
  6: { fontSize: '14px', lineHeight: '16px' },
}

const StyledHeading = styled.h1<{ headingSize: HeadingLevel }>`
  &.${Classes.HEADING} {
    font-size: ${({ headingSize }) =>
      BLUEPRINT_HEADING_SIZES[headingSize].fontSize};
    line-height: ${({ headingSize }) =>
      BLUEPRINT_HEADING_SIZES[headingSize].lineHeight};
  }
`

interface IHeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  level: HeadingLevel
  size?: HeadingLevel
}

const Heading = forwardRef<HTMLHeadingElement, IHeadingProps>(function Heading(
  { level, size = level, className, ...props },
  ref
) {
  return (
    <StyledHeading
      as={`h${level}` as 'h1'}
      headingSize={size}
      className={classnames(Classes.HEADING, className)}
      ref={ref}
      {...props}
    />
  )
})

export default Heading
