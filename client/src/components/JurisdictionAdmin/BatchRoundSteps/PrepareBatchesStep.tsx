import React from 'react'
import { UL } from '@blueprintjs/core'
import { IJurisdiction } from '../../UserContext'
import { IRound } from '../../AuditAdmin/useRoundsAuditAdmin'
import { StepPanel, StepPanelColumn, StepActions } from '../../Atoms/Steps'
import Heading from '../../Atoms/Heading'
import DownloadBatchTallySheetsButton from './DownloadBatchTallySheetsButton'
import LinkButton from '../../Atoms/LinkButton'
import DownloadBatchRetrievalListButton from './DownloadBatchRetrievalListButton'
import DownloadStackLabelsButton from './DownloadStackLabelsButton'

interface IPrepareBatchesStepProps {
  nextStepUrl: string
  jurisdiction: IJurisdiction
  round: IRound
}

const PrepareBatchesStep: React.FC<IPrepareBatchesStepProps> = ({
  nextStepUrl,
  jurisdiction,
  round,
}) => (
  <>
    <StepPanel>
      <StepPanelColumn>
        <Heading level={3} size={5}>
          Retrieve Batches from Storage
        </Heading>
        <p>
          <DownloadBatchRetrievalListButton
            electionId={jurisdiction.election.id}
            jurisdictionId={jurisdiction.id}
            roundId={round.id}
            intent="primary"
          />
        </p>
        <span>For each batch in the retrieval list:</span>
        <UL>
          <li>Find the container in storage</li>
          <li>Perform the required chain of custody verification steps</li>
          <li>Take the batch of ballots out of the container and stack them</li>
        </UL>
      </StepPanelColumn>
      <StepPanelColumn>
        <Heading level={3} size={5}>
          Print Batch Tally Sheets
        </Heading>
        <p>
          <DownloadBatchTallySheetsButton
            electionId={jurisdiction.election.id}
            auditName={jurisdiction.election.auditName}
            jurisdictionId={jurisdiction.id}
            jurisdictionName={jurisdiction.name}
            roundId={round.id}
            intent="primary"
          />
        </p>
        <p>
          There will be one tally sheet for each batch. Use these tally sheets
          when recording the audited votes in each batch.
        </p>
      </StepPanelColumn>
      <StepPanelColumn>
        <Heading level={3} size={5}>
          Print Stack Labels
        </Heading>
        <p>
          <DownloadStackLabelsButton
            auditName={jurisdiction.election.auditName}
            electionId={jurisdiction.election.id}
            jurisdictionId={jurisdiction.id}
            jurisdictionName={jurisdiction.name}
            intent="primary"
          />
        </p>
        <p>
          There will be one stack label per candidate, along with labels for
          votes requiring additional review. Use these labels when sorting
          audited votes.
        </p>
      </StepPanelColumn>
    </StepPanel>
    <StepActions
      right={
        <LinkButton to={nextStepUrl} intent="primary" rightIcon="chevron-right">
          Continue
        </LinkButton>
      }
    />
  </>
)

export default PrepareBatchesStep
