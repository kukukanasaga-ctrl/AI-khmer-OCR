import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

/**
 * Which tool the right-hand dock is showing. One at a time, and `null` when the dock is closed:
 * the dock is a place for the tools that support a conversation, never a second navigation.
 */
export type DockTab = "files" | "pins" | "sources";

interface UiState {
  dock: DockTab | null;
  /** Citation the Sources tab should reveal, set when a chip under an answer is clicked. */
  citationFocus: number | null;
  /** The conversation whose citations the Sources tab lists. */
  sourcesMessage: number | null;
}

const initialState: UiState = {
  dock: null,
  citationFocus: null,
  sourcesMessage: null,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    /** Opens a tab, or closes the dock when the open tab is toggled again. */
    toggleDock(state, action: PayloadAction<DockTab>) {
      state.dock = state.dock === action.payload ? null : action.payload;
      state.citationFocus = null;
    },
    openDock(state, action: PayloadAction<DockTab>) {
      state.dock = action.payload;
      state.citationFocus = null;
    },
    closeDock(state) {
      state.dock = null;
      state.citationFocus = null;
    },
    /** A citation chip under an answer: open Sources and reveal that citation. */
    showCitation(state, action: PayloadAction<{ message: number; citation: number }>) {
      state.dock = "sources";
      state.sourcesMessage = action.payload.message;
      state.citationFocus = action.payload.citation;
    },
  },
});

export const { toggleDock, openDock, closeDock, showCitation } = uiSlice.actions;
export default uiSlice.reducer;
