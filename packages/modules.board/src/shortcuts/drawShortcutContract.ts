/** Совпадает с публичным пропом shortcutController у @ibodr/draw. */
export type DrawShortcutController = {
  instanceId: string;
  owns(id: string): boolean;
};
