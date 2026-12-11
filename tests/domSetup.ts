// A DOM for component tests. Import this first: React reads `window` and
// `document` while it is being loaded.
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
const g = globalThis as unknown as Record<string, unknown>
for (const name of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'Element', 'Node', 'KeyboardEvent', 'MouseEvent', 'Event']) {
  Object.defineProperty(g, name, { configurable: true, writable: true, value: name === 'window' ? dom.window : (dom.window as unknown as Record<string, unknown>)[name] })
}
g.IS_REACT_ACT_ENVIRONMENT = true
// jsdom has no layout: every element counts as visible for the focus trap.
dom.window.HTMLElement.prototype.getClientRects = function () {
  return [{}] as unknown as DOMRectList
}

export default dom
