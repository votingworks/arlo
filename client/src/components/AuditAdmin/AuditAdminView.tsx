import React, { useRef } from 'react'
import { useParams, Redirect, useHistory } from 'react-router-dom'
import { Spinner, Intent, AnchorButton } from '@blueprintjs/core'
import { useQueryClient } from 'react-query'
import {
  useRounds,
  isDrawSampleComplete,
  drawSampleError,
  isDrawingSample,
  useStartNextRound,
  useUndoRoundStart,
  StartNextRound,
  roundsQueryKey,
  IRound,
  useFinishRound,
} from './useRoundsAuditAdmin'
import { jurisdictionsQueryKey, useJurisdictions } from '../useJurisdictions'
import { useContests } from '../useContests'
import { useAuditSettings } from '../useAuditSettings'
import { Wrapper, Inner } from '../Atoms/Wrapper'
import Heading from '../Atoms/Heading'
import { AuditAdminStatusBox } from '../Atoms/StatusBox'
import { RefreshTag } from '../Atoms/RefreshTag'
import AsyncButton from '../Atoms/AsyncButton'
import { apiDownload } from '../utilities'
import Setup from './Setup/Setup'
import Progress from './Progress/Progress'

interface IParams {
  electionId: string
  view: 'setup' | 'progress' | ''
}

const AuditAdminView: React.FC = () => {
  const { electionId, view } = useParams<IParams>()

  const queryClient = useQueryClient()
  const history = useHistory()
  const lastFetchedRounds = useRef<IRound[] | null>(null)
  const roundsQuery = useRounds(electionId, {
    refetchInterval: rounds =>
      rounds && isDrawingSample(rounds) ? 1000 : false,
    onSuccess: rounds => {
      // If we ever see the round status change from drawing to complete,
      // redirect to the progress view and reload jurisdiction progress.
      // This is a bit of a hacky way to do it, but there's not really a better
      // way supported with react-query.
      if (
        lastFetchedRounds.current &&
        !isDrawSampleComplete(lastFetchedRounds.current) &&
        isDrawSampleComplete(rounds)
      ) {
        queryClient.invalidateQueries(jurisdictionsQueryKey(electionId))
        history.push(`/election/${electionId}/progress`)
      }
      lastFetchedRounds.current = rounds
    },
  })
  const jurisdictionsQuery = useJurisdictions(electionId)
  const startNextRoundMutation = useStartNextRound(electionId)
  const finishRoundMutation = useFinishRound(electionId)
  const undoRoundStartMutation = useUndoRoundStart(electionId)

  const contestsQuery = useContests(electionId)
  const auditSettingsQuery = useAuditSettings(electionId)

  if (
    !jurisdictionsQuery.isSuccess ||
    !contestsQuery.isSuccess ||
    !roundsQuery.isSuccess ||
    !auditSettingsQuery.isSuccess
  ) {
    return null // Still loading
  }

  const contests = contestsQuery.data
  const rounds = roundsQuery.data
  const auditSettings = auditSettingsQuery.data
  const jurisdictions = jurisdictionsQuery.data

  if (isDrawingSample(rounds)) {
    return (
      <Wrapper>
        <Inner>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: '100%',
              marginTop: '100px',
            }}
          >
            <div style={{ marginBottom: '20px' }}>
              <Spinner size={Spinner.SIZE_LARGE} intent={Intent.PRIMARY} />
            </div>
            <Heading level={1} size={3}>
              Drawing a random sample of ballots...
            </Heading>
            <p>For large elections, this can take a couple of minutes.</p>
          </div>
        </Inner>
      </Wrapper>
    )
  }

  const startNextRound: StartNextRound = async (sampleSizes, randomSeed) => {
    const nextRoundNum =
      rounds.length === 0 ? 1 : rounds[rounds.length - 1].roundNum + 1
    await startNextRoundMutation.mutateAsync({
      sampleSizes,
      roundNum: nextRoundNum,
      ...(randomSeed !== undefined && { randomSeed }),
    })
    return true
  }

  const finishRound = async () => {
    await finishRoundMutation.mutateAsync()
  }

  const undoRoundStart = async () => {
    await undoRoundStartMutation.mutateAsync()
  }

  switch (view) {
    case 'setup':
      return (
        <Wrapper>
          <AuditAdminStatusBox
            rounds={rounds}
            startNextRound={startNextRound}
            finishRound={finishRound}
            undoRoundStart={undoRoundStart}
            jurisdictions={jurisdictions}
            contests={contests}
            auditSettings={auditSettings}
          />
          <Setup
            electionId={electionId}
            auditSettings={auditSettings}
            startNextRound={startNextRound}
            isAuditStarted={rounds.length > 0}
          />
        </Wrapper>
      )
    case 'progress': {
      const isAuditComplete =
        rounds.length > 0 && rounds[rounds.length - 1].isAuditComplete
      return (
        <Wrapper>
          <AuditAdminStatusBox
            rounds={rounds}
            startNextRound={startNextRound}
            finishRound={finishRound}
            undoRoundStart={undoRoundStart}
            jurisdictions={jurisdictions}
            contests={contests}
            auditSettings={auditSettings}
          >
            <>
              {/* Nothing changes once the audit is complete, so no refreshing */}
              {!isAuditComplete && (
                <RefreshTag
                  refresh={() => {
                    queryClient.invalidateQueries(roundsQueryKey(electionId))
                    queryClient.invalidateQueries(
                      jurisdictionsQueryKey(electionId)
                    )
                  }}
                />
              )}
              <div
                style={{
                  display: 'flex',
                  gap: '5px',
                  marginTop: isAuditComplete ? '20px' : '10px',
                }}
              >
                {isAuditComplete && (
                  <AsyncButton
                    intent="primary"
                    icon="download"
                    onClick={() =>
                      apiDownload(`/election/${electionId}/report`)
                    }
                  >
                    Download Audit Report
                  </AsyncButton>
                )}
                <AnchorButton
                  icon="download"
                  href={`/api/election/${electionId}/batch-tallies/summed-by-jurisdiction-csv`}
                >
                  Download Reported Results
                </AnchorButton>
                {rounds.length > 0 &&
                  (auditSettings.auditType === 'BATCH_COMPARISON' ||
                    auditSettings.auditType === 'BALLOT_COMPARISON') && (
                    <AsyncButton
                      icon="flag"
                      onClick={() =>
                        apiDownload(
                          `/election/${electionId}/discrepancy-report`
                        )
                      }
                    >
                      Download Discrepancy Report
                    </AsyncButton>
                  )}
              </div>
            </>
          </AuditAdminStatusBox>
          {!drawSampleError(rounds) && (
            <Inner aria-label="Audit Progress">
              <Progress
                jurisdictions={jurisdictions}
                auditSettings={auditSettings}
                contests={contests}
                round={rounds.length > 0 ? rounds[rounds.length - 1] : null}
              />
            </Inner>
          )}
        </Wrapper>
      )
    }
    default:
      return (
        <Redirect
          to={
            rounds.length > 0
              ? `/election/${electionId}/progress`
              : `/election/${electionId}/setup`
          }
        />
      )
  }
}

export default AuditAdminView
