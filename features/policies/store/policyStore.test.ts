import { describe, it, expect, beforeEach } from 'vitest';
import { usePolicyStore } from './policyStore';

describe('policyStore', () => {
  beforeEach(() => {
    // Reset store to initial state
    usePolicyStore.setState({
      openDocumentId: null,
      openDocumentName: null,
      currentReadEventId: null,
      completionRules: null,
    });
  });

  it('starts with null state', () => {
    const state = usePolicyStore.getState();
    expect(state.openDocumentId).toBeNull();
    expect(state.openDocumentName).toBeNull();
    expect(state.currentReadEventId).toBeNull();
    expect(state.completionRules).toBeNull();
  });

  it('openViewer sets document id and name', () => {
    usePolicyStore.getState().openViewer('doc-123', 'Test Policy');
    const state = usePolicyStore.getState();
    expect(state.openDocumentId).toBe('doc-123');
    expect(state.openDocumentName).toBe('Test Policy');
  });

  it('openViewer resets readEventId and completionRules', () => {
    const store = usePolicyStore.getState();
    store.setReadEventId('event-1');
    store.setCompletionRules({ min_time_seconds: 30, min_scroll_depth: 70, min_pages_ratio: 80 });

    store.openViewer('doc-456', 'Another Policy');
    const state = usePolicyStore.getState();
    expect(state.currentReadEventId).toBeNull();
    expect(state.completionRules).toBeNull();
  });

  it('closeViewer resets all state', () => {
    const store = usePolicyStore.getState();
    store.openViewer('doc-123', 'Test Policy');
    store.setReadEventId('event-1');
    store.setCompletionRules({ min_time_seconds: 30, min_scroll_depth: 70, min_pages_ratio: 80 });

    store.closeViewer();
    const state = usePolicyStore.getState();
    expect(state.openDocumentId).toBeNull();
    expect(state.openDocumentName).toBeNull();
    expect(state.currentReadEventId).toBeNull();
    expect(state.completionRules).toBeNull();
  });

  it('setReadEventId updates the read event ID', () => {
    usePolicyStore.getState().setReadEventId('event-abc');
    expect(usePolicyStore.getState().currentReadEventId).toBe('event-abc');
  });

  it('setCompletionRules updates the rules', () => {
    const rules = { min_time_seconds: 60, min_scroll_depth: 80, min_pages_ratio: 90 };
    usePolicyStore.getState().setCompletionRules(rules);
    expect(usePolicyStore.getState().completionRules).toEqual(rules);
  });

  // ── Edge cases ──

  it('opening a new document replaces previous document state', () => {
    const store = usePolicyStore.getState();
    store.openViewer('doc-1', 'First Policy');
    store.setReadEventId('event-1');
    store.setCompletionRules({ min_time_seconds: 30, min_scroll_depth: 70, min_pages_ratio: 80 });

    // Open a different document
    store.openViewer('doc-2', 'Second Policy');
    const state = usePolicyStore.getState();
    expect(state.openDocumentId).toBe('doc-2');
    expect(state.openDocumentName).toBe('Second Policy');
    expect(state.currentReadEventId).toBeNull();
    expect(state.completionRules).toBeNull();
  });

  it('closing and reopening preserves no stale state', () => {
    const store = usePolicyStore.getState();
    store.openViewer('doc-1', 'Test');
    store.setReadEventId('event-1');
    store.closeViewer();
    store.openViewer('doc-2', 'Fresh');
    const state = usePolicyStore.getState();
    expect(state.currentReadEventId).toBeNull();
    expect(state.completionRules).toBeNull();
  });

  it('handles empty string document name', () => {
    usePolicyStore.getState().openViewer('doc-1', '');
    expect(usePolicyStore.getState().openDocumentName).toBe('');
  });

  it('setReadEventId can be called before openViewer', () => {
    usePolicyStore.getState().setReadEventId('event-orphan');
    expect(usePolicyStore.getState().currentReadEventId).toBe('event-orphan');
    expect(usePolicyStore.getState().openDocumentId).toBeNull();
  });

  it('setCompletionRules can be overwritten multiple times', () => {
    const store = usePolicyStore.getState();
    store.setCompletionRules({ min_time_seconds: 10, min_scroll_depth: 10, min_pages_ratio: 10 });
    store.setCompletionRules({ min_time_seconds: 99, min_scroll_depth: 99, min_pages_ratio: 99 });
    expect(usePolicyStore.getState().completionRules).toEqual({
      min_time_seconds: 99,
      min_scroll_depth: 99,
      min_pages_ratio: 99,
    });
  });
});
