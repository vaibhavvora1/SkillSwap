import sanitizeHtml from 'sanitize-html';

export const cleanText = (value) =>
  sanitizeHtml(String(value ?? ''), { allowedTags: [], allowedAttributes: {} }).trim();
