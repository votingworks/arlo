import React, { useState } from 'react'
import { Redirect, Route, Switch } from 'react-router-dom'
import { toast } from 'react-toastify'
import styled from 'styled-components'
import { Button, Classes, AnchorButton, Tooltip, H1 } from '@blueprintjs/core'
import { useForm } from 'react-hook-form'
import { useAuthDataContext } from '../UserContext'
import { Wrapper, SupportToolsInner } from '../Atoms/Wrapper'
import {
  useOrganizations,
  useCreateOrganization,
  useActiveElections,
  useRoundProgress,
  IElectionBase,
} from './support-api'
import { List, LinkItem } from './List'
import Audit from './Audit'
import Organization from './Organization'
import Jurisdiction from './Jurisdiction'
import { AuditStatusTag, Row } from './shared'
import { FilterInput } from '../Atoms/Table'
import SectionHeading from '../Atoms/SectionHeading'
import LinkButton from '../Atoms/LinkButton'

const SupportToolsOuterColumn = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;

  @media (max-width: 480px) {
    flex: none;
    width: 100%;
  }
`

const SupportTools: React.FC = () => {
  const auth = useAuthDataContext()
  if (!auth) return null // Still loading
  if (!auth.supportUser) return <Redirect to="/" />

  return (
    <Wrapper>
      <SupportToolsInner>
        <Switch>
          <Route exact path="/support">
            <SupportToolsOuterColumn>
              <Row>
                <H1>Support Tools</H1>
              </Row>
              <Row>
                <div style={{ flex: '0 0 25%' }}>
                  <Organizations />
                </div>
                <div style={{ flex: '0 1 50%' }}>
                  <ActiveAudits />
                </div>
                <div style={{ flex: '0 0 25%' }}>
                  <Tools />
                </div>
              </Row>
            </SupportToolsOuterColumn>
          </Route>
          <Route exact path="/support/archived-orgs">
            <SupportToolsOuterColumn>
              <Row>
                <H1>Support Tools</H1>
              </Row>
              <Row>
                <div style={{ flex: '0 0 25%' }}>
                  <Organizations archived />
                </div>
              </Row>
            </SupportToolsOuterColumn>
          </Route>
          <Route
            path="/support/orgs/:organizationId"
            render={({ match }) => (
              <Organization organizationId={match.params.organizationId} />
            )}
          />
          <Route
            path="/support/audits/:electionId"
            render={({ match }) => (
              <Audit electionId={match.params.electionId} />
            )}
          />
          <Route
            path="/support/jurisdictions/:jurisdictionId"
            render={({ match }) => (
              <Jurisdiction jurisdictionId={match.params.jurisdictionId} />
            )}
          />
        </Switch>
      </SupportToolsInner>
    </Wrapper>
  )
}

const ActiveAudits = () => {
  const elections = useActiveElections()

  if (!elections.isSuccess) return null

  return (
    <>
      <SectionHeading level={2} size={3}>
        Active Audits
      </SectionHeading>
      <List>
        {elections.data.map(election => (
          <LinkItem key={election.id} to={`/support/audits/${election.id}`}>
            <div style={{ width: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ color: 'black' }}>
                    {election.organization.name}
                  </div>
                  <div className="bp3-text-large">{election.auditName}</div>
                </div>
                <AuditStatusTag currentRound={election.currentRound} />
              </div>
              {election.currentRound && !election.currentRound.endedAt && (
                <RoundProgress
                  electionId={election.id}
                  auditType={election.auditType}
                />
              )}
            </div>
          </LinkItem>
        ))}
      </List>
    </>
  )
}

// Loaded separately for each audit, since computing discrepancies can be slow
// for large comparison audits
const RoundProgress = ({
  electionId,
  auditType,
}: {
  electionId: string
  auditType: IElectionBase['auditType']
}) => {
  const roundProgress = useRoundProgress(electionId)

  if (!roundProgress.isSuccess || !roundProgress.data) return null
  const { jurisdictions, discrepancyCount } = roundProgress.data

  return (
    <div
      className={`${Classes.TEXT_MUTED} ${Classes.TEXT_SMALL}`}
      style={{ marginTop: '5px' }}
    >
      {jurisdictions.numComplete}/{jurisdictions.numTotal} jurisdictions
      finalized
      {discrepancyCount !== null &&
        (auditType === 'BATCH_COMPARISON'
          ? ` · ${
              discrepancyCount === 1
                ? '1 batch contest with a pending discrepancy'
                : `${discrepancyCount} batch contests with pending discrepancies`
            }`
          : ` · ${discrepancyCount} ${
              discrepancyCount === 1 ? 'discrepancy' : 'discrepancies'
            }`)}
    </div>
  )
}

const Organizations = ({ archived = false }: { archived?: boolean }) => {
  const organizations = useOrganizations()
  const [filterText, setFilterText] = useState<string>('')

  if (!organizations.isSuccess) return null

  return (
    <>
      <SectionHeading level={2} size={3}>
        {archived ? 'Archived Organizations' : 'Organizations'}
      </SectionHeading>
      <FilterInput
        label="Filter organizations"
        onChange={setFilterText}
        placeholder="Filter organizations..."
        value={filterText}
      />
      <List style={{ marginTop: '20px' }}>
        {organizations.data
          .filter(org => Boolean(org.archivedAt) === archived)
          .filter(org =>
            org.name
              .toLocaleLowerCase()
              .includes(filterText.toLocaleLowerCase())
          )
          .map(organization => (
            <LinkItem
              key={organization.id}
              to={`/support/orgs/${organization.id}`}
            >
              {organization.name}
            </LinkItem>
          ))}
      </List>
    </>
  )
}

const Tools = () => {
  const createOrganization = useCreateOrganization()

  const { register, handleSubmit, reset, formState } = useForm<{
    name: string
  }>()

  const onSubmitCreateOrganization = async ({ name }: { name: string }) => {
    try {
      await createOrganization.mutateAsync({ name })
      toast.success(
        `Created organization for '${name}'. You will find it in the Organizations list.`
      )
      reset()
    } catch (error) {
      // Do nothing - errors toasted by queryClient
    }
  }

  return (
    <>
      <SectionHeading level={2} size={3}>
        Tools
      </SectionHeading>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <form
          style={{ display: 'flex', gap: '8px' }}
          onSubmit={handleSubmit(onSubmitCreateOrganization)}
        >
          <Button
            type="submit"
            icon="insert"
            loading={formState.isSubmitting}
            disabled={!formState.isDirty}
            style={{ flexShrink: 0 }}
          >
            Create Org
          </Button>
          <input
            aria-label="Organization name"
            type="text"
            name="name"
            className={Classes.INPUT}
            placeholder="Organization name"
            ref={register}
            style={{ width: '100%' }}
          />
        </form>
        <div>
          <Tooltip
            content={
              <p>
                Export a list of Audit Admins and Jurisdiction Managers for all
                audits completed in the last 12 weeks.
              </p>
            }
          >
            <AnchorButton
              icon="download"
              intent="none"
              href="/api/support/organizations/users"
            >
              Download User List
            </AnchorButton>
          </Tooltip>
        </div>
        <div>
          <LinkButton icon="archive" to="/support/archived-orgs">
            View Archived Organizations
          </LinkButton>
        </div>
      </div>
    </>
  )
}

export default SupportTools
