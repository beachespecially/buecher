import indexHtml from '../../index.html?raw';

// The UI clones <template>s and the icon sprite from index.html, so tests need them in the document.
const parsed = new DOMParser().parseFromString(indexHtml, 'text/html');
for (const element of parsed.body.querySelectorAll('template, svg.sprite')) {
  document.body.append(document.importNode(element, true));
}
