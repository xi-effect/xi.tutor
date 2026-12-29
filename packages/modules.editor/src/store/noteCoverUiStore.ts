import { create } from 'zustand';

type NoteCoverUiStore = {
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
};

export const useNoteCoverUiStore = create<NoteCoverUiStore>((set) => ({
  pickerOpen: false,
  setPickerOpen: (pickerOpen) => set({ pickerOpen }),
}));
