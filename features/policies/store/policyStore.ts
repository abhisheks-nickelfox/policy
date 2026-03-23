import { create } from 'zustand';

interface CompletionRules {
  min_time_seconds: number;
  min_scroll_depth: number;
  min_pages_ratio: number;
}

interface PolicyViewerState {
  openDocumentId: string | null;
  openDocumentName: string | null;
  currentReadEventId: string | null;
  completionRules: CompletionRules | null;

  openViewer: (id: string, name: string) => void;
  closeViewer: () => void;
  setReadEventId: (id: string) => void;
  setCompletionRules: (rules: CompletionRules) => void;
}

export const usePolicyStore = create<PolicyViewerState>((set) => ({
  openDocumentId: null,
  openDocumentName: null,
  currentReadEventId: null,
  completionRules: null,

  openViewer: (id, name) =>
    set({
      openDocumentId: id,
      openDocumentName: name,
      currentReadEventId: null,
      completionRules: null,
    }),

  closeViewer: () =>
    set({
      openDocumentId: null,
      openDocumentName: null,
      currentReadEventId: null,
      completionRules: null,
    }),

  setReadEventId: (id) => set({ currentReadEventId: id }),
  setCompletionRules: (rules) => set({ completionRules: rules }),
}));
