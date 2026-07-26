import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
};

export async function sendEmail(input: SendEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("Email delivery is not configured");

  const { idempotencyKey, ...payload } = input;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify({ from, ...payload }),
  });

  if (!response.ok) {
    throw new Error(`Email provider rejected the request with status ${response.status}`);
  }
}

export function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] || character);
}

export function renderEmailMarkdown(markdown: string) {
  return sanitizeHtml(marked.parse(markdown) as string, {
    allowedTags: ["p", "br", "strong", "em", "ul", "ol", "li", "h1", "h2", "h3", "code", "pre", "blockquote", "a"],
    allowedAttributes: { a: ["href"] },
    allowedSchemes: ["http", "https"],
  });
}
