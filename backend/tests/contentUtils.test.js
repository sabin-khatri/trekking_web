import { describe, expect, it } from 'vitest';
import { renderSafeMarkdown, slugifyContent } from '../contentUtils.js';

describe('blog content helpers', () => {
  it('creates stable URL-safe slugs and limits their size', () => {
    expect(slugifyContent('  Everest Base Camp: A Guide! ')).toBe('everest-base-camp-a-guide');
    expect(slugifyContent('x'.repeat(200))).toHaveLength(160);
  });

  it('keeps safe formatting while stripping script tags and javascript links', () => {
    const html = renderSafeMarkdown('## Safe heading\n\n<script>alert(1)</script> [bad](javascript:alert(2))');
    expect(html).toContain('<h2>Safe heading</h2>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('href="javascript:');
  });
});
