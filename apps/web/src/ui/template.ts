/** Clones the (single-root) `<template id="…">` from index.html into the current document. */
export function instantiate<T extends HTMLElement = HTMLElement>(templateId: string): T {
  const template = document.getElementById(templateId);
  const root = template instanceof HTMLTemplateElement ? template.content.firstElementChild : null;
  if (!root) throw new Error(`Missing template #${templateId}`);
  return document.importNode(root, true) as T;
}

/** Finds the element marked with `data-ref="name"` in `root` (or `root` itself). Throws if the template does not contain it. */
export function ref<T extends Element = HTMLElement>(root: ParentNode, name: string): T {
  const selector = `[data-ref="${name}"]`;
  const element = root instanceof Element && root.matches(selector) ? (root as unknown as T) : root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element ${selector}`);
  return element;
}

/** Joins the non-empty parts with a middle dot, e.g. "Autor · 2004 · Gelesen". */
export function joinMeta(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(' · ');
}
