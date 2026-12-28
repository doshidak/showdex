/**
 * Selector for Showdex elements that define the selection boundary.
 *
 * * Includes dnd-kit's accessibility live region, which renders as a sibling after the module root.
 *
 * @since 1.4.2
 */
const SelectionBoundarySelector = '.showdex-module, [id^=\'DndLiveRegion\']';

const BattleControlsSelector = '.battle-controls';

const getElement = (node: Node | null): Element | null => (
  node?.nodeType === 1 ? node as Element : node?.parentElement
);

/**
 * Determines whether a selection crosses a Showdex boundary between Showdex and the battle controls.
 *
 * * Chrome can anchor a double-click in empty battle-room space inside `.battle-controls` and extend
 *   the range into a selectable Showdex panel; when the controls re-render, the anchor clamps to the
 *   controls container and selects all of its buttons.
 * * Selections wholly inside or wholly outside Showdex are left alone, including selections that span
 *   a panel from elsewhere on the page (such as Ctrl/Cmd+A). Selections crossing the boundary in
 *   either direction are cleared when the endpoint outside Showdex is in `.battle-controls`.
 *
 * @since 1.4.2
 */
export const selectionLeaksBetweenShowdexAndControls = (
  selection: Selection,
  boundaries: Iterable<Element>,
): boolean => {
  if (!selection?.rangeCount || selection.isCollapsed || !selection.anchorNode || !selection.focusNode) {
    return false;
  }

  let anchorInside = false;
  let focusInside = false;

  for (const boundary of boundaries) {
    if (!anchorInside && boundary.contains(selection.anchorNode)) {
      anchorInside = true;
    }

    if (!focusInside && boundary.contains(selection.focusNode)) {
      focusInside = true;
    }

    if (anchorInside && focusInside) {
      return false;
    }
  }

  if (anchorInside === focusInside) {
    return false;
  }

  const outsideElement = getElement(anchorInside ? selection.focusNode : selection.anchorNode);

  return !!outsideElement?.closest(BattleControlsSelector);
};

/**
 * Clears native selections that leak between Showdex and the battle controls.
 *
 * * Keeps Showdex panel text selectable while preventing double-clicks in empty battle-room space
 *   from leaking a selection into the panel and, on controls re-render, over the battle buttons.
 *
 * @since 1.4.2
 */
export const preventShowdexSelectionLeak = (): void => {
  document.addEventListener('selectionchange', () => {
    const selection = window.getSelection();

    if (
      selection
        && selectionLeaksBetweenShowdexAndControls(
          selection,
          document.querySelectorAll(SelectionBoundarySelector),
        )
    ) {
      selection.removeAllRanges();
    }
  });
};
