import { create } from 'zustand';
import type { ActiveBlockT } from '../types';

export type EditorModalT = 'insertImageLink' | 'insertEmbed' | null;

type useInterfaceStoreT = {
  activeCellControls: string | null;
  isAddNewNode: string | null;
  setActiveCellControls: (newValue: string | null) => void;
  setIsAddNewNode: (newValue: string | null) => void;
  activeModal: EditorModalT;
  openModal: (modal: Exclude<EditorModalT, null>) => void;
  closeModal: () => void;
  isBlockMenuOpen: boolean;
  setBlockMenuOpen: (open: boolean) => void;
  cloudPickerOpen: boolean;
  mathBankPickerOpen: boolean;
  insertAnchor: ActiveBlockT | undefined;
  ownerId: string | null;
  setOwnerId: (ownerId: string | null) => void;
  openCloudPicker: (anchor?: ActiveBlockT) => void;
  closeCloudPicker: () => void;
  openMathBankPicker: (anchor?: ActiveBlockT) => void;
  closeMathBankPicker: () => void;
};

export const useInterfaceStore = create<useInterfaceStoreT>()((set) => ({
  activeCellControls: null,
  isAddNewNode: null,
  setActiveCellControls: (newValue) => set({ activeCellControls: newValue }),
  setIsAddNewNode: (newValue) => set({ isAddNewNode: newValue }),
  activeModal: null,
  openModal: (modal) => set({ activeModal: modal }),
  closeModal: () => set({ activeModal: null }),
  isBlockMenuOpen: false,
  setBlockMenuOpen: (open) => set({ isBlockMenuOpen: open }),
  cloudPickerOpen: false,
  mathBankPickerOpen: false,
  insertAnchor: undefined,
  ownerId: null,
  setOwnerId: (ownerId) => set({ ownerId }),
  openCloudPicker: (anchor) =>
    set({ cloudPickerOpen: true, mathBankPickerOpen: false, insertAnchor: anchor }),
  closeCloudPicker: () => set({ cloudPickerOpen: false, insertAnchor: undefined }),
  openMathBankPicker: (anchor) =>
    set({ mathBankPickerOpen: true, cloudPickerOpen: false, insertAnchor: anchor }),
  closeMathBankPicker: () => set({ mathBankPickerOpen: false, insertAnchor: undefined }),
}));
