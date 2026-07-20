'use client'

import { useState } from 'react'
import { marked } from 'marked'
import sanitizeHtml from 'sanitize-html'

interface MarkdownEditorProps {
  value: string
  onChange: (value: string) => void
  onSave?: () => void
}

export default function MarkdownEditor({ value, onChange, onSave }: MarkdownEditorProps) {
  const [preview, setPreview] = useState(false)

  const handleChange = (newValue: string) => {
    onChange(newValue)
  }

  const handleSave = () => {
    onSave?.()
  }

  // Use proper marked + sanitize-html for safe preview (security improvement)
  const sanitizeOptions = {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'img']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'title'],
      a: ['href', 'name', 'target'],
    },
  };

  const renderPreview = (text: string) => {
    const html = marked.parse(text) as string;
    return sanitizeHtml(html, sanitizeOptions);
  }

  return (
    <div className="border border-white/10 rounded-2xl overflow-hidden bg-zinc-900">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-sm">
        <div className="flex gap-4">
          <button 
            onClick={() => setPreview(false)} 
            className={!preview ? "text-white font-medium" : "text-white/50"}
          >
            Edit
          </button>
          <button 
            onClick={() => setPreview(true)} 
            className={preview ? "text-white font-medium" : "text-white/50"}
          >
            Preview
          </button>
        </div>
        <button 
          onClick={handleSave}
          className="px-3 py-1 text-xs bg-white text-black rounded"
        >
          Save Draft
        </button>
      </div>

      {!preview ? (
        <textarea
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          className="w-full h-96 p-4 bg-transparent font-mono text-sm resize-y focus:outline-none"
          placeholder="Write your changelog in Markdown..."
        />
      ) : (
        <div 
          className="prose prose-invert p-4 min-h-[24rem] text-sm" 
          dangerouslySetInnerHTML={{ __html: renderPreview(value) }} 
        />
      )}

      <div className="border-t border-white/10 px-4 py-2 text-[10px] text-white/40">
        Supports # headings, **bold**, *italic*, - lists
      </div>
    </div>
  )
}
