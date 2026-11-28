import { reactive } from 'vue'

export const wordSearchState = reactive({
  visible: false,
  initialQuery: '',
})

export function openWordSearch(query = '') {
  wordSearchState.initialQuery = query
  wordSearchState.visible = true
}

export function closeWordSearch() {
  wordSearchState.visible = false
}

export function toggleWordSearch() {
  wordSearchState.visible = !wordSearchState.visible
}

export function useWordSearch() {
  return {
    state: wordSearchState,
    open: openWordSearch,
    close: closeWordSearch,
    toggle: toggleWordSearch,
  }
}
