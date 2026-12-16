export type Child = Node | string | null | undefined | false;
type EventHandler = (event: Event) => void;
type PropValue = string | number | boolean | EventHandler | null | undefined;
export type Props = Record<string, PropValue>;

/** DOM properties that must be set as property instead of attribute to take effect. */
const PROPERTY_KEYS = new Set(['value', 'checked', 'disabled', 'hidden']);

/**
 * Creates an element. Children are always inserted as text nodes or elements, never parsed as HTML,
 * so titles from external APIs cannot inject markup.
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  applyProps(element, props);
  element.append(...children.filter((child): child is Node | string => child !== null && child !== undefined && child !== false));
  return element;
}

function applyProps(element: HTMLElement, props: Props): void {
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;

    if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'class') {
      element.className = String(value);
    } else if (PROPERTY_KEYS.has(key)) {
      (element as unknown as Record<string, unknown>)[key] = value;
    } else {
      element.setAttribute(key, value === true ? '' : String(value));
    }
  }
}

export function setChildren(parent: Element, ...children: Child[]): void {
  parent.replaceChildren(...children.filter((child): child is Node | string => child !== null && child !== undefined && child !== false));
}
