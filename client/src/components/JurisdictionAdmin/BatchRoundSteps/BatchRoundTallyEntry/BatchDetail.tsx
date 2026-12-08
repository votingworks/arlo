import classnames from 'classnames'
import React, { useState } from 'react'
import styled from 'styled-components'
import uuidv4 from 'uuidv4'
import {
  Button,
  ButtonGroup,
  Classes,
  Colors,
  HTMLTable,
  Menu,
  MenuItem,
  Popover,
  Spinner,
  Tab,
  Tabs,
} from '@blueprintjs/core'
import { SubmitHandler, useForm } from 'react-hook-form'

import Heading, { HeadingLevel } from '../../../Atoms/Heading'
import { ButtonRow } from '../../../Atoms/Layout'
import { Detail } from '../../../Atoms/ListAndDetail'
import { IBatch, IBatchResultTallySheet } from '../../useBatchResults'
import { IContest } from '../../../../types'
import { sum } from '../../../../utils/number'

const BatchNameRow = styled.div`
  align-items: flex-start;
  display: flex;
  justify-content: space-between;
`

interface ITabsWrapperProps {
  isAnimationEnabled?: boolean
}

// More on why this is needed can be found below, where it's used
const TabsWrapper = styled.div<ITabsWrapperProps>`
  .${Classes.TAB_LIST} {
    flex-wrap: wrap;
    row-gap: 8px;
  }

  .${Classes.TAB_INDICATOR_WRAPPER} {
    transition-duration: ${({ isAnimationEnabled }) =>
      isAnimationEnabled === false ? '0ms' : undefined};
  }
`

const AddSheetButton = styled(Button)`
  .${Classes.BUTTON_TEXT} {
    white-space: nowrap;
  }
`

const BatchResultTallySheetTable = styled(HTMLTable).attrs({
  bordered: true,
  striped: true,
})`
  &.${Classes.HTML_TABLE} {
    border: 1px solid ${Colors.LIGHT_GRAY1};
    margin-bottom: 16px;
    margin-top: 16px;
    table-layout: fixed;
    width: 100%;
  }

  &.${Classes.HTML_TABLE} thead tr:not(:last-child) {
    border-bottom: 1px solid ${Colors.LIGHT_GRAY1};
  }

  &.${Classes.HTML_TABLE} tbody tr {
    height: 56px;
  }

  &.${Classes.HTML_TABLE} td {
    vertical-align: middle;
  }

  /*
   * Hide arrows/spinners from number inputs
   * Reference: https://www.w3schools.com/howto/howto_css_hide_arrow_number.asp
   * Chrome, Edge, Safari
   */
  &.${Classes.HTML_TABLE} input::-webkit-inner-spin-button,
  &.${Classes.HTML_TABLE} input::-webkit-outer-spin-button {
    /* stylelint-disable-next-line property-no-vendor-prefix */
    -webkit-appearance: none;
    margin: 0;
  }

  /* Firefox */
  &.${Classes.HTML_TABLE} input[type='number'] {
    /* stylelint-disable-next-line property-no-vendor-prefix */
    -moz-appearance: textfield;
  }
`

const BatchResultTallySheetButtonRow = styled(ButtonRow).attrs({
  alignItems: 'center',
})`
  min-height: 30px;
`

const RowSpacer = styled.div`
  flex-grow: 1;
`

const VOTE_TOTALS_TAB_ID = 'vote-totals'

// Sheet names are unique but not static. If we were to use sheet names as the IDs and keys
// assigned to tabs and panels, renaming a sheet would cause components to unexpectedly unmount,
// remount, and reset state. So we add and use our own stable client-side IDs.
// TODO: Add and use DB-persisted IDs instead
interface IBatchResultTallySheetStateEntry extends IBatchResultTallySheet {
  id: string
}

interface ITab {
  id: string
  name: string
}

function sheetToSheetStateEntry(
  sheet: IBatchResultTallySheet
): IBatchResultTallySheetStateEntry {
  return { ...sheet, id: uuidv4() }
}

function sheetStateEntryToSheet(
  sheetStateEntry: IBatchResultTallySheetStateEntry
): IBatchResultTallySheet {
  return {
    name: sheetStateEntry.name,
    results: sheetStateEntry.results,
  }
}

// Sheets from earlier rounds stay on the batch, so their names are taken
function defaultSheetName(roundNum: number, sheetNumber: number) {
  return roundNum === 1
    ? `Sheet ${sheetNumber}`
    : `Round ${roundNum} Sheet ${sheetNumber}`
}

function constructEmptySheet(sheetName: string): IBatchResultTallySheet {
  return {
    name: sheetName,
    results: {},
  }
}

function tabsFromSheets(sheets: IBatchResultTallySheetStateEntry[]): ITab[] {
  if (sheets.length === 1) {
    return [{ id: sheets[0].id, name: 'Vote Totals' }]
  }
  return [
    { id: VOTE_TOTALS_TAB_ID, name: 'Vote Totals' },
    ...sheets.map(sheet => ({ id: sheet.id, name: sheet.name })),
  ]
}

interface IBatchDetailProps {
  areResultsFinalized: boolean
  batch: IBatch
  batchNameRef: React.Ref<HTMLHeadingElement>
  contests: IContest[]
  headingLevel: HeadingLevel
  isEditing: boolean
  roundNum: number
  saveBatchResults: (
    resultTallySheets: IBatchResultTallySheet[]
  ) => Promise<void>
  setIsEditing: (isEditing: boolean) => void

  // Require a key to ensure that the state within this component resets when a different batch is
  // selected
  key: string
}

const BatchDetail: React.FC<IBatchDetailProps> = ({
  areResultsFinalized,
  batch,
  batchNameRef,
  contests,
  headingLevel,
  isEditing,
  roundNum,
  saveBatchResults,
  setIsEditing,
}) => {
  const [sheets, setSheets] = useState<IBatchResultTallySheetStateEntry[]>(
    (batch.resultTallySheets.length === 0
      ? [constructEmptySheet(defaultSheetName(roundNum, 1))]
      : batch.resultTallySheets
    ).map(sheetToSheetStateEntry)
  )
  const [newAndUnsavedSheetId, setNewAndUnsavedSheetId] = useState<
    string | null
  >(null)
  const tabs = tabsFromSheets(sheets)
  const [selectedTabId, setSelectedTabId] = useState(tabs[0].id)
  const [isTabsAnimationEnabled, setIsTabsAnimationEnabled] = useState(true)
  const [areAdditionalActionsOpen, setAreAdditionalActionsOpen] =
    useState(false)
  const [isRemovingSheet, setIsRemovingSheet] = useState(false)

  const currentSheetIndex = sheets.findIndex(
    sheet => sheet.id === selectedTabId
  )

  // ---------- Handlers (start) ----------

  const addSheet = async () => {
    const isSheetNameAlreadyTaken = (sheetName: string) =>
      sheets.some(sheet => sheet.name === sheetName)

    let incrementToAvoidNamingConflict = 0
    let newSheetName = defaultSheetName(roundNum, sheets.length + 1)
    while (isSheetNameAlreadyTaken(newSheetName)) {
      incrementToAvoidNamingConflict += 1
      newSheetName = defaultSheetName(
        roundNum,
        sheets.length + 1 + incrementToAvoidNamingConflict
      )
    }
    const newSheet = sheetToSheetStateEntry(constructEmptySheet(newSheetName))
    const updatedSheets = [...sheets, newSheet]

    // Update client-side state but don't save the new sheet to the backend until tallies are
    // entered
    setSheets(updatedSheets)
    setNewAndUnsavedSheetId(newSheet.id)
    setSelectedTabId(
      // If we've just switched from a single sheet to multiple sheets, select the first sheet
      // instead of the second
      updatedSheets.length === 2 ? updatedSheets[0].id : newSheet.id
    )
    setIsEditing(true)
  }

  const updateCurrentSheet = async (updatedSheet: IBatchResultTallySheet) => {
    const updatedSheets = sheets.map((sheet, i) =>
      i === currentSheetIndex ? { ...updatedSheet, id: sheet.id } : sheet
    )

    const isSwitchingFromSingleSheetToMultipleSheets =
      sheets.length === 2 &&
      currentSheetIndex === 0 &&
      newAndUnsavedSheetId === sheets[1].id
    if (isSwitchingFromSingleSheetToMultipleSheets) {
      // When switching from a single sheet to multiple sheets, we open the first sheet in edit
      // mode. We need to auto-populate the second sheet with 0s behind the scenes to avoid errors
      // upon saving the first sheet
      const secondSheetResults: { [choiceId: string]: number } = {}
      contests
        .flatMap(contest => contest.choices)
        .forEach(choice => {
          secondSheetResults[choice.id] = 0
        })
      updatedSheets[1] = { ...sheets[1], results: secondSheetResults }
    }

    await saveBatchResults(updatedSheets.map(sheetStateEntryToSheet))
    setSheets(updatedSheets)
    setNewAndUnsavedSheetId(null)
  }

  const removeCurrentSheet = async () => {
    setIsRemovingSheet(true)

    let updatedSheets = sheets.filter((_, i) => i !== currentSheetIndex)
    if (updatedSheets.length === 1) {
      // If we're dropping back to 1 sheet, reset the name of that sheet back to the default
      updatedSheets = [
        { ...updatedSheets[0], name: defaultSheetName(roundNum, 1) },
      ]
    }

    await saveBatchResults(updatedSheets.map(sheetStateEntryToSheet))
    setSheets(updatedSheets)
    setSelectedTabId(
      // Auto-select the next sheet (or last sheet if none)
      updatedSheets[Math.min(currentSheetIndex, updatedSheets.length - 1)].id
    )
    setIsRemovingSheet(false)
    setAreAdditionalActionsOpen(false)
  }

  const discardNewAndUnsavedSheet = () => {
    const updatedSheets = sheets.filter(
      sheet => newAndUnsavedSheetId !== sheet.id
    )

    setSheets(updatedSheets)
    setNewAndUnsavedSheetId(null)
    setSelectedTabId(
      // Auto-select the next sheet (or last sheet if none)
      updatedSheets[Math.min(currentSheetIndex, updatedSheets.length - 1)].id
    )
  }

  const enableEditing = () => {
    setIsEditing(true)
  }

  const disableEditing = () => {
    setIsTabsAnimationEnabled(false)
    setTimeout(() => {
      setIsTabsAnimationEnabled(true)
    }, 250)
    setIsEditing(false)
  }

  const openAdditionalActions = () => {
    setAreAdditionalActionsOpen(true)
  }

  const closeAdditionalActions = () => {
    setAreAdditionalActionsOpen(false)
  }

  // ---------- Handlers (end) ----------

  return (
    <Detail>
      <BatchNameRow>
        <Heading
          level={headingLevel}
          ref={batchNameRef}
          size={4}
          // Match the height of the batch search bar such that the batch name and search bar are
          // vertically middle aligned
          style={{ lineHeight: '30px' }}
          tabIndex={-1}
        >
          {batch.name}
        </Heading>
        {sheets.length > 1 && (
          <AddSheetButton
            disabled={areResultsFinalized || isEditing || isRemovingSheet}
            icon="add"
            minimal
            onClick={addSheet}
          >
            Add Sheet
          </AddSheetButton>
        )}
      </BatchNameRow>

      {/* When editing one of multiple sheets, BatchResultTallySheet renders its own tab bar with
        a sheet name form input replacing the selected tab, so we hide this main tab bar */}
      {(!isEditing || sheets.length === 1) && (
        // When editing is finished and we render this tab bar again, we don't want to re-animate
        // selection of the already selected tab. The Tabs `animate` prop doesn't respond well to
        // being toggled back and forth, so we disable and re-enable animation through our own
        // wrapper
        <TabsWrapper isAnimationEnabled={isTabsAnimationEnabled}>
          <Tabs
            id={batch.id}
            onChange={(newTabId: string) => {
              setSelectedTabId(newTabId)
            }}
            selectedTabId={selectedTabId}
          >
            {tabs.map(tab => (
              <Tab disabled={isRemovingSheet} id={tab.id} key={tab.id}>
                {tab.name}
              </Tab>
            ))}
          </Tabs>
        </TabsWrapper>
      )}

      <BatchResultTallySheet
        addSheet={addSheet}
        areAdditionalActionsOpen={areAdditionalActionsOpen}
        areResultsFinalized={areResultsFinalized}
        batch={batch}
        closeAdditionalActions={closeAdditionalActions}
        contests={contests}
        disableEditing={disableEditing}
        discardNewAndUnsavedSheet={discardNewAndUnsavedSheet}
        enableEditing={enableEditing}
        headingLevel={(headingLevel + 1) as HeadingLevel}
        isEditing={isEditing}
        isRemovingSheet={isRemovingSheet}
        key={selectedTabId}
        newAndUnsavedSheetId={newAndUnsavedSheetId}
        openAdditionalActions={openAdditionalActions}
        removeSheet={removeCurrentSheet}
        selectedTabId={selectedTabId}
        sheets={sheets}
        updateSheet={updateCurrentSheet}
      />
    </Detail>
  )
}

interface IBatchResultTallySheetProps {
  addSheet: () => Promise<void>
  areAdditionalActionsOpen: boolean
  areResultsFinalized: boolean
  batch: IBatch
  closeAdditionalActions: () => void
  contests: IContest[]
  disableEditing: () => void
  discardNewAndUnsavedSheet: () => void
  enableEditing: () => void
  headingLevel: HeadingLevel
  isEditing: boolean
  isRemovingSheet: boolean
  newAndUnsavedSheetId: string | null
  openAdditionalActions: () => void
  removeSheet: () => Promise<void>
  selectedTabId: string
  sheets: IBatchResultTallySheetStateEntry[]
  updateSheet: (updatedSheet: IBatchResultTallySheet) => Promise<void>

  // Require a key to ensure that the state within this component resets when a different sheet is
  // selected
  key: string
}

const BatchResultTallySheet: React.FC<IBatchResultTallySheetProps> = ({
  addSheet,
  areAdditionalActionsOpen,
  areResultsFinalized,
  batch,
  closeAdditionalActions,
  contests,
  disableEditing,
  discardNewAndUnsavedSheet,
  enableEditing,
  headingLevel,
  isEditing,
  isRemovingSheet,
  newAndUnsavedSheetId,
  openAdditionalActions,
  removeSheet,
  selectedTabId,
  sheets,
  updateSheet,
}) => {
  const tabs = tabsFromSheets(sheets)
  const selectedTabTitleId = `${Classes.TAB}-title_${batch.id}_${selectedTabId}`
  const isTotalsSheet = selectedTabId === VOTE_TOTALS_TAB_ID
  const selectedSheet = isTotalsSheet
    ? null
    : sheets.find(sheet => sheet.id === selectedTabId)
  const isSelectedSheetNewAndUnsaved = selectedSheet
    ? selectedSheet.id === newAndUnsavedSheetId
    : false

  const formMethods = useForm<IBatchResultTallySheet>({
    defaultValues: selectedSheet
      ? sheetStateEntryToSheet(selectedSheet)
      : undefined,
    // Don't unregister inputs when they unmount (the default is switched from true to false in v7)
    shouldUnregister: false,
  })
  const {
    errors,
    formState,
    handleSubmit,
    register,
    reset: resetForm,
  } = formMethods
  // Important gotcha! You have to access properties on the formState to subscribe to it:
  // https://github.com/react-hook-form/react-hook-form/issues/9002
  const { isSubmitting } = formState

  const discardChanges = async () => {
    resetForm()
    disableEditing()
    discardNewAndUnsavedSheet()
  }

  const onValidSubmit: SubmitHandler<IBatchResultTallySheet> = async sheet => {
    try {
      await updateSheet(sheet)
    } catch {
      // Errors are automatically toasted by the queryClient
      return
    }
    disableEditing()
  }

  return (
    <>
      {isEditing && sheets.length > 1 && (
        // A special tab bar with a sheet name form input replacing the selected tab, rendered here
        // instead of in the parent component so that we can create a separate react-hook-form form
        // per sheet (sharing the form across sheets requires diligent resetting)
        <TabsWrapper>
          <Tabs id={batch.id} selectedTabId={selectedTabId}>
            {tabs.map(tab =>
              selectedTabId === tab.id ? (
                <input
                  aria-label="Sheet Name"
                  // Should be fine accessibility-wise, having read and considered the accessibility
                  // warning under
                  // https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input#autofocus, since
                  // we're auto-focusing after a relevant user action and the input is clearly
                  // labeled
                  // eslint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus={isSelectedSheetNewAndUnsaved}
                  className={classnames(
                    Classes.INPUT,
                    errors.name && Classes.INTENT_DANGER
                  )}
                  id={selectedTabTitleId}
                  key={tab.id}
                  name="name"
                  readOnly={isSubmitting}
                  ref={register({
                    required: true,
                  })}
                />
              ) : (
                <Tab disabled id={tab.id} key={tab.id}>
                  {tab.name}
                </Tab>
              )
            )}
          </Tabs>
        </TabsWrapper>
      )}

      <div
        // Since we have to render two tab bars, we aren't able to use the tab bar's built-in
        // `panel` prop and have to manually apply attributes for tab panel accessibility
        aria-labelledby={selectedTabTitleId}
        id={`${Classes.TAB_PANEL}_${batch.id}_${selectedTabId}`}
        role="tabpanel"
      >
        {contests.map((contest, contestIndex) => (
          <BatchResultTallySheetTable key={contest.id}>
            <thead>
              <tr>
                <th>
                  <Heading level={headingLevel} size={5} style={{ margin: 0 }}>
                    {contest.name}
                  </Heading>
                </th>
              </tr>
              <tr>
                <th>Choice</th>
                <th>Votes</th>
              </tr>
            </thead>
            <tbody>
              {contest.choices.map((choice, choiceIndex) => (
                <tr key={choice.id}>
                  <td>{choice.name}</td>
                  <td>
                    {isTotalsSheet ? (
                      <span>
                        {sum(
                          sheets.map(sheet => sheet.results[choice.id] ?? 0)
                        ).toLocaleString()}
                      </span>
                    ) : isEditing ? (
                      <input
                        aria-label={`${choice.name} Votes`}
                        // Should be fine accessibility-wise, having read and considered the
                        // accessibility warning under
                        // https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input#autofocus,
                        // since we're auto-focusing after a relevant user action and the input is
                        // clearly labeled
                        // eslint-disable-next-line jsx-a11y/no-autofocus
                        autoFocus={
                          !isSelectedSheetNewAndUnsaved &&
                          contestIndex === 0 &&
                          choiceIndex === 0
                        }
                        className={classnames(
                          Classes.INPUT,
                          errors.results?.[choice.id] && Classes.INTENT_DANGER
                        )}
                        name={`results[${choice.id}]`}
                        readOnly={isSubmitting}
                        ref={register({
                          min: 0,
                          required: true,
                          valueAsNumber: true,
                        })}
                        type="number"
                      />
                    ) : (
                      <span>
                        {(
                          selectedSheet?.results[choice.id] ?? ''
                        ).toLocaleString()}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </BatchResultTallySheetTable>
        ))}

        <BatchResultTallySheetButtonRow>
          {batch.lastEditedBy && !isEditing && (
            <span className={Classes.TEXT_MUTED}>
              Last edited by: {batch.lastEditedBy}
            </span>
          )}
          <RowSpacer />
          {(() => {
            if (selectedTabId === VOTE_TOTALS_TAB_ID) {
              return areResultsFinalized ? (
                <span>Select a sheet to view tallies</span>
              ) : (
                <span>Select a sheet to edit tallies</span>
              )
            }
            if (isEditing) {
              return (
                <>
                  <Button
                    disabled={isSubmitting}
                    icon="delete"
                    minimal
                    onClick={discardChanges}
                  >
                    Discard Changes
                  </Button>
                  <Button
                    icon="tick"
                    intent="primary"
                    loading={isSubmitting}
                    onClick={handleSubmit(onValidSubmit)}
                  >
                    {sheets.length === 1 ? 'Save Tallies' : 'Save Sheet'}
                  </Button>
                </>
              )
            }
            return (
              <ButtonGroup>
                <Button
                  intent="primary"
                  disabled={areResultsFinalized || isRemovingSheet}
                  icon="edit"
                  onClick={enableEditing}
                >
                  {sheets.length === 1 ? 'Edit Tallies' : 'Edit Sheet'}
                </Button>
                <Popover
                  content={
                    <Menu>
                      {sheets.length === 1 ? (
                        <MenuItem
                          icon="applications"
                          onClick={addSheet}
                          text="Use Multiple Tally Sheets"
                        />
                      ) : (
                        <MenuItem
                          disabled={isRemovingSheet}
                          icon={isRemovingSheet ? undefined : 'remove'}
                          onClick={removeSheet}
                          shouldDismissPopover={false}
                          text={
                            isRemovingSheet ? (
                              <Spinner size={20} />
                            ) : (
                              'Remove Sheet'
                            )
                          }
                        />
                      )}
                    </Menu>
                  }
                  isOpen={areAdditionalActionsOpen || isRemovingSheet}
                  onClose={closeAdditionalActions}
                  position="bottom"
                >
                  <Button
                    intent="primary"
                    aria-label="Additional Actions"
                    disabled={areResultsFinalized || isRemovingSheet}
                    icon="caret-down"
                    onClick={openAdditionalActions}
                  />
                </Popover>
              </ButtonGroup>
            )
          })()}
        </BatchResultTallySheetButtonRow>
      </div>
    </>
  )
}

export default BatchDetail
