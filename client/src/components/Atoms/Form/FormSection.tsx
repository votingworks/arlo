import React, { ReactNode } from 'react'
import styled from 'styled-components'
import SectionHeading from '../SectionHeading'
import { HeadingLevel } from '../Heading'

export const Section = styled.div`
  margin: 20px 0 30px 0;
  h5 {
    margin-bottom: 3px;
  }
`

export const FormSectionDescription = styled.div`
  margin: 10px 0;
  max-width: 540px;
`

interface IProps {
  label?: string
  headingLevel?: HeadingLevel
  description?: string
  children: ReactNode
  style?: React.CSSProperties
}

const FormSection: React.FC<IProps> = ({
  label,
  headingLevel = 3,
  description,
  children,
  style,
}: IProps) => {
  return (
    <Section style={style}>
      {label ? (
        <SectionHeading level={headingLevel} size={4}>
          {label}
        </SectionHeading>
      ) : undefined}
      {description ? (
        <FormSectionDescription>{description}</FormSectionDescription>
      ) : undefined}
      {children}
    </Section>
  )
}

export default FormSection
