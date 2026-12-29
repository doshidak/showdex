import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  preventShowdexSelectionLeak,
  selectionLeaksBetweenShowdexAndControls,
} from './preventShowdexSelectionLeak';

const makeNode = (options: { inControls?: boolean } = {}): Node => ({
  nodeType: 1,
  closest: (selector: string) => (
    options.inControls && selector === '.battle-controls' ? ({} as Element) : null
  ),
}) as unknown as Node;

const makeTextNode = (parentElement: Node): Node => ({
  nodeType: 3,
  parentElement,
}) as unknown as Node;

const makeBoundary = (...contained: Node[]): Element => ({
  contains: (node: Node | null) => !!node && contained.includes(node),
}) as unknown as Element;

const makeSelection = (
  anchorNode: Node | null,
  focusNode: Node | null,
  overrides: Partial<Selection> = {},
): Selection => ({
  anchorNode,
  focusNode,
  rangeCount: 1,
  isCollapsed: false,
  ...overrides,
}) as unknown as Selection;

describe('selectionLeaksBetweenShowdexAndControls()', () => {
  it('returns true when a selection starts in the battle controls and ends inside Showdex', () => {
    const controls = makeNode({ inControls: true });
    const inside = makeNode();
    const boundary = makeBoundary(inside);

    expect(
      selectionLeaksBetweenShowdexAndControls(makeSelection(controls, inside), [boundary]),
    ).toBe(true);
  });

  it('returns true when a selection starts inside Showdex and ends in the battle controls', () => {
    const inside = makeNode();
    const controls = makeNode({ inControls: true });
    const boundary = makeBoundary(inside);

    expect(
      selectionLeaksBetweenShowdexAndControls(makeSelection(inside, controls), [boundary]),
    ).toBe(true);
  });

  it('returns true when the endpoint in the battle controls is a text node', () => {
    const controlsText = makeTextNode(makeNode({ inControls: true }));
    const inside = makeNode();
    const boundary = makeBoundary(inside);

    expect(
      selectionLeaksBetweenShowdexAndControls(makeSelection(controlsText, inside), [boundary]),
    ).toBe(true);
  });

  it('returns false when both endpoints are inside Showdex', () => {
    const firstInside = makeNode();
    const secondInside = makeNode();
    const boundary = makeBoundary(firstInside, secondInside);

    expect(
      selectionLeaksBetweenShowdexAndControls(
        makeSelection(firstInside, secondInside),
        [boundary],
      ),
    ).toBe(false);
  });

  it('returns false when both endpoints are outside Showdex', () => {
    const firstOutside = makeNode();
    const secondOutside = makeNode();
    const boundary = makeBoundary(makeNode());

    expect(
      selectionLeaksBetweenShowdexAndControls(
        makeSelection(firstOutside, secondOutside),
        [boundary],
      ),
    ).toBe(false);
  });

  it('returns false when outside Showdex is not in the battle controls', () => {
    const outside = makeNode();
    const inside = makeNode();
    const boundary = makeBoundary(inside);

    expect(
      selectionLeaksBetweenShowdexAndControls(makeSelection(outside, inside), [boundary]),
    ).toBe(false);
  });

  it('returns false when a selection from Showdex ends outside the battle controls', () => {
    const inside = makeNode();
    const outside = makeNode();
    const boundary = makeBoundary(inside);

    expect(
      selectionLeaksBetweenShowdexAndControls(makeSelection(inside, outside), [boundary]),
    ).toBe(false);
  });

  it('returns false for collapsed selections', () => {
    const controls = makeNode({ inControls: true });
    const boundary = makeBoundary(controls);

    expect(
      selectionLeaksBetweenShowdexAndControls(
        makeSelection(controls, controls, { isCollapsed: true }),
        [boundary],
      ),
    ).toBe(false);
  });

  it('returns false when there are no selection ranges', () => {
    const controls = makeNode({ inControls: true });
    const inside = makeNode();
    const boundary = makeBoundary(inside);

    expect(
      selectionLeaksBetweenShowdexAndControls(
        makeSelection(controls, inside, { rangeCount: 0 }),
        [boundary],
      ),
    ).toBe(false);
  });
});

describe('preventShowdexSelectionLeak()', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const stubSelectionListener = (selection: Selection, boundary: Element) => {
    let selectionChangeHandler: (() => void) | undefined;

    const documentStub = {
      addEventListener: vi.fn((event: string, handler: () => void) => {
        if (event === 'selectionchange') {
          selectionChangeHandler = handler;
        }
      }),
      querySelectorAll: vi.fn(() => [boundary]),
    };

    vi.stubGlobal('document', documentStub);
    vi.stubGlobal('window', { getSelection: () => selection });

    return { documentStub, getHandler: () => selectionChangeHandler };
  };

  it('clears selections crossing between Showdex and the battle controls on selectionchange', () => {
    const inside = makeNode();
    const removeAllRanges = vi.fn();
    const selection = makeSelection(makeNode({ inControls: true }), inside, { removeAllRanges });
    const { documentStub, getHandler } = stubSelectionListener(selection, makeBoundary(inside));

    preventShowdexSelectionLeak();

    expect(documentStub.addEventListener).toHaveBeenCalledWith(
      'selectionchange',
      expect.any(Function),
    );
    expect(getHandler()).toBeTypeOf('function');

    getHandler()?.();

    expect(documentStub.querySelectorAll).toHaveBeenCalledWith(
      '.showdex-module, [id^=\'DndLiveRegion\']',
    );
    expect(removeAllRanges).toHaveBeenCalledTimes(1);
  });

  it('keeps selections spanning a Showdex boundary from outside the battle controls', () => {
    const inside = makeNode();
    const removeAllRanges = vi.fn();
    const selection = makeSelection(makeNode(), inside, { removeAllRanges });
    const { getHandler } = stubSelectionListener(selection, makeBoundary(inside));

    preventShowdexSelectionLeak();
    getHandler()?.();

    expect(removeAllRanges).not.toHaveBeenCalled();
  });

  it('keeps selections wholly outside Showdex', () => {
    const removeAllRanges = vi.fn();
    const selection = makeSelection(makeNode(), makeNode(), { removeAllRanges });
    const { getHandler } = stubSelectionListener(selection, makeBoundary(makeNode()));

    preventShowdexSelectionLeak();
    getHandler()?.();

    expect(removeAllRanges).not.toHaveBeenCalled();
  });
});
