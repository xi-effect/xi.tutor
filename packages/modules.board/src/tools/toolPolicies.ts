export type ToolBehavior = 'persistent' | 'single' | 'edit-after-create' | 'temporary';

export type ToolPolicy = {
  behavior: ToolBehavior;
  supportsRepeat: boolean;
};

/**
 * Продуктовая политика инструментов sovlium.
 * Движок хранит только isToolLocked; решение, какой инструмент можно
 * перевести в многократное создание, принимается здесь.
 */
export const TOOL_POLICIES = {
  select: { behavior: 'persistent', supportsRepeat: false },
  hand: { behavior: 'persistent', supportsRepeat: false },
  draw: { behavior: 'persistent', supportsRepeat: false },
  highlight: { behavior: 'persistent', supportsRepeat: false },
  eraser: { behavior: 'persistent', supportsRepeat: false },
  laser: { behavior: 'persistent', supportsRepeat: false },
  zoom: { behavior: 'temporary', supportsRepeat: false },
  text: { behavior: 'edit-after-create', supportsRepeat: false },
  note: { behavior: 'edit-after-create', supportsRepeat: true },
  arrow: { behavior: 'single', supportsRepeat: true },
  line: { behavior: 'single', supportsRepeat: true },
  geo: { behavior: 'single', supportsRepeat: true },
  'xi-geo': { behavior: 'single', supportsRepeat: true },
  'xi-triangle': { behavior: 'single', supportsRepeat: true },
  'xi-trapezoid': { behavior: 'single', supportsRepeat: true },
  'math-figure': { behavior: 'single', supportsRepeat: true },
  'coordinate-axes': { behavior: 'single', supportsRepeat: true },
  frame: { behavior: 'single', supportsRepeat: true },
  emoji: { behavior: 'single', supportsRepeat: true },
  'emoji-sticker': { behavior: 'single', supportsRepeat: true },
  'flip-card': { behavior: 'single', supportsRepeat: true },
} as const satisfies Record<string, ToolPolicy>;

export type BoardToolId = keyof typeof TOOL_POLICIES;

const SHAPE_GROUP_TOOLS = new Set([
  'xi-geo',
  'xi-triangle',
  'xi-trapezoid',
  'math-figure',
  'coordinate-axes',
]);

/** Кнопки тулбара sovlium и соответствующие идентификаторы редактора. */
export const TOOLBAR_ACTION_TO_TOOL: Record<string, BoardToolId> = {
  select: 'select',
  hand: 'hand',
  pen: 'draw',
  text: 'text',
  geo: 'xi-geo',
  arrow: 'arrow',
  eraser: 'eraser',
  laser: 'laser',
  sticker: 'note',
  frame: 'frame',
  emoji: 'emoji',
  'emoji-sticker': 'emoji-sticker',
  'coordinate-axes': 'coordinate-axes',
  'flip-card': 'flip-card',
  line: 'line',
};

const UNKNOWN_TOOL_POLICY: ToolPolicy = { behavior: 'single', supportsRepeat: false };

export function getRootToolId(toolId: string): string {
  return toolId.split('.')[0] ?? toolId;
}

export function getToolPolicy(toolId: string): ToolPolicy {
  const root = getRootToolId(toolId);
  return TOOL_POLICIES[root as BoardToolId] ?? UNKNOWN_TOOL_POLICY;
}

export function toolSupportsRepeat(toolId: string): boolean {
  return getToolPolicy(toolId).supportsRepeat;
}

export function isShapeGroupTool(toolId: string): boolean {
  return SHAPE_GROUP_TOOLS.has(getRootToolId(toolId));
}

export function toolbarActionSupportsRepeat(action: string): boolean {
  const toolId = TOOLBAR_ACTION_TO_TOOL[action] ?? action;
  if (action === 'geo') {
    return [...SHAPE_GROUP_TOOLS].some((id) => toolSupportsRepeat(id));
  }
  if (action === 'arrow') {
    return toolSupportsRepeat('arrow') || toolSupportsRepeat('line');
  }
  if (action === 'emoji') {
    return toolSupportsRepeat('emoji') || toolSupportsRepeat('emoji-sticker');
  }
  return toolSupportsRepeat(toolId);
}

export function repeatHintKey(action: string, repeating: boolean): string | null {
  if (!toolbarActionSupportsRepeat(action)) return null;
  if (repeating) return 'navbar.repeatEscape';
  switch (action) {
    case 'geo':
      return 'navbar.repeatShapes';
    case 'arrow':
      return 'navbar.repeatArrows';
    case 'sticker':
      return 'navbar.repeatStickers';
    case 'emoji':
      return 'navbar.repeatEmojis';
    case 'frame':
      return 'navbar.repeatFrames';
    default:
      return 'navbar.repeatGeneric';
  }
}
