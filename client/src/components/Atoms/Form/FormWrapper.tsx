import React, { ReactNode } from 'react'
import styled from 'styled-components'
import SectionHeading from '../SectionHeading'

const StyledFormWrapper = styled.section`
  display: block;
  position: relative;
  max-width: 30rem;
  text-align: left;
`

interface IProps {
  title?: string
  children?: ReactNode
}

const FormWrapper: React.FC<IProps> = ({ children, title }: IProps) => (
  <StyledFormWrapper aria-label={title}>
    {title && (
      <SectionHeading level={2} size={3}>
        {title}
      </SectionHeading>
    )}
    {children}
  </StyledFormWrapper>
)

export default React.memo(FormWrapper)
