import { Extension, Node } from '@tiptap/core';
import { goToNextCell, tableEditing } from '@tiptap/pm/tables';

const roles: Record<string, string> = {
  table: 'table',
  tableRow: 'row',
  tableCell: 'cell',
  tableHeader: 'header_cell',
};
const cell = (name: string, tag: string) =>
  Node.create({
    name,
    content: 'block+',
    isolating: true,
    addAttributes() {
      return {
        colspan: { default: 1, parseHTML: (el) => Number(el.getAttribute('colspan')) || 1 },
        rowspan: { default: 1, parseHTML: (el) => Number(el.getAttribute('rowspan')) || 1 },
        colwidth: { default: null, rendered: false },
      };
    },
    parseHTML() {
      return [{ tag }];
    },
    renderHTML({ HTMLAttributes }) {
      return [tag, HTMLAttributes, 0];
    },
  });
export const tables = [
  Node.create({
    name: 'table',
    group: 'block',
    content: 'tableRow+',
    isolating: true,
    parseHTML() {
      return [{ tag: 'table' }];
    },
    renderHTML() {
      return ['table', ['tbody', 0]];
    },
  }),
  Node.create({
    name: 'tableRow',
    content: '(tableCell | tableHeader)+',
    parseHTML() {
      return [{ tag: 'tr' }];
    },
    renderHTML() {
      return ['tr', 0];
    },
  }),
  cell('tableCell', 'td'),
  cell('tableHeader', 'th'),
  Extension.create({
    name: 'tableControls',
    extendNodeSchema(extension) {
      return roles[extension.name] ? { tableRole: roles[extension.name] } : {};
    },
    addProseMirrorPlugins() {
      return [tableEditing()];
    },
    addKeyboardShortcuts() {
      return {
        Tab: () => goToNextCell(1)(this.editor.state, this.editor.view.dispatch),
        'Shift-Tab': () => goToNextCell(-1)(this.editor.state, this.editor.view.dispatch),
      };
    },
  }),
];
export const emptyTable = {
  type: 'table',
  content: Array.from({ length: 3 }, () => ({
    type: 'tableRow',
    content: Array.from({ length: 3 }, () => ({
      type: 'tableCell',
      content: [{ type: 'paragraph' }],
    })),
  })),
};
