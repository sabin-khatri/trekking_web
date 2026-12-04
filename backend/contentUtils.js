import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

export const slugifyContent = (text) => String(text).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 160);
export const renderSafeMarkdown = (markdown) => sanitizeHtml(marked.parse(String(markdown), { async: false }), { allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'h3', 'table', 'thead', 'tbody', 'tr', 'th', 'td']), allowedAttributes: { a: ['href', 'name', 'target', 'rel'], img: ['src', 'alt', 'title', 'width', 'height'], '*': ['class'] }, allowedSchemes: ['http', 'https', 'mailto'] });
