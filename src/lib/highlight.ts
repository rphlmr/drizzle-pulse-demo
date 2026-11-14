import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import typescript from 'shiki/langs/typescript.mjs';
import tsx from 'shiki/langs/tsx.mjs';
import light from 'shiki/themes/github-light.mjs';
import dark from 'shiki/themes/github-dark.mjs';

// Loaded only when a source modal opens. Share the highlighter across blocks;
// load just the two languages used in this example instead of every grammar.
const highlighter = createHighlighterCore({
  themes: [light, dark],
  langs: [typescript, tsx],
  engine: createJavaScriptRegexEngine(),
});

/** Render a TypeScript or TSX source file with both light and dark themes. */
export async function highlightCode(path: string, content: string) {
  return (await highlighter).codeToHtml(content, {
    lang: path.endsWith('.tsx') ? 'tsx' : 'typescript',
    themes: { light: 'github-light', dark: 'github-dark' },
  });
}
