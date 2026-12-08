import React from 'react'
import styled from 'styled-components'
import {
  Button,
  Classes,
  Colors,
  IconName,
  InputGroup,
} from '@blueprintjs/core'

/**
 * A set of components to render a list-and-detail panel
 *
 * Example usage:
 *
 *  <ListAndDetail>
 *    <List>
 *      <ListItem>Item 1</ListItem>
 *      <ListItem selected>Item 2</ListItem>
 *    </List>
 *    <Detail>
 *      {detailsForSelectedListItem}
 *    </Detail>
 *  </ListAndDetail>
 */

export const ListAndDetail = styled.div`
  display: grid;
  grid-template-columns: 240px 1fr;
  height: 100%;
  width: 100%;
`

// ---------- List ----------

const ListContainer = styled.div`
  display: flex;
  flex-direction: column;
  border-right: 1px solid ${Colors.LIGHT_GRAY2};
  height: 0; /* Remove from the height calculation of the parent */
  min-height: 100%; /* Take up the full height of the parent (based on the detail panel) */
`

const ListSearch = styled.div`
  border-bottom: 1px solid ${Colors.LIGHT_GRAY2};
  padding: 16px 12px;
`

const ListItems = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  padding-bottom: 40px;
  overflow-y: auto; /* Scroll the items if there are too many to fit */
`

interface IListProps {
  search?: {
    label: string
    onChange: (query: string) => void
    placeholder: string
  }
}

export const List: React.FC<IListProps> = ({ search, children }) => {
  return (
    <ListContainer>
      {search && (
        <ListSearch role="search">
          <InputGroup
            aria-label={search.label}
            leftIcon="search"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              search.onChange(e.target.value)
            }
            placeholder={search.placeholder}
            type="search"
          />
        </ListSearch>
      )}
      <ListItems>{children}</ListItems>
    </ListContainer>
  )
}

// ---------- ListItem ----------

// Blueprint <Button intent="primary" minimal> hover color
const SELECTED_LIST_ITEM_COLOR = 'rgba(19, 124, 189, 0.15)'

const ListItemContainer = styled.li<{ selected?: boolean }>`
  .${Classes.BUTTON} {
    background-color: ${props =>
      props.selected ? SELECTED_LIST_ITEM_COLOR : 'transparent'};
    border-bottom: 1px solid ${Colors.LIGHT_GRAY4};
    border-radius: 0;
    padding: 12px 16px;
    width: 100%;
  }

  .${Classes.BUTTON}:hover:not(:active) {
    background-color: ${props =>
      props.selected ? SELECTED_LIST_ITEM_COLOR : Colors.LIGHT_GRAY4};
  }

  .${Classes.BUTTON}:active {
    border-bottom: 1px solid ${Colors.LIGHT_GRAY1};
    border-top: 1px solid ${Colors.LIGHT_GRAY1};
    margin-top: -1px;
  }
`

interface IListItemProps {
  children?: React.ReactNode
  onClick: () => void
  rightIcon?: IconName
  selected?: boolean
}

export const ListItem: React.FC<IListItemProps> = ({
  children,
  onClick,
  rightIcon,
  selected,
}) => {
  return (
    <ListItemContainer selected={selected}>
      <Button
        alignText="left"
        aria-current={selected ? 'true' : undefined}
        intent={selected ? 'primary' : undefined}
        minimal
        onClick={onClick}
        rightIcon={rightIcon}
      >
        {children}
      </Button>
    </ListItemContainer>
  )
}

export const ListSearchNoResults = styled.div`
  padding: 12px 16px;
`

// ---------- Detail ----------

export const Detail = styled.div`
  padding: 16px;
`
