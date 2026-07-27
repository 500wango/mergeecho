'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import MarkdownEditor from './MarkdownEditor'
import type { Dictionary } from '@/lib/i18n'
import { t } from '@/lib/i18n/format'

interface Candidate {
  id: string
  title: string
  summary: string
  category: string
}

type Tone = 'plain' | 'professional' | 'friendly' | 'technical'
type Audience = 'customer' | 'developer' | 'internal' | 'support'
type DraftLabels = Dictionary['draftEditor']

interface DraftEditorProps {
  projectId: string
  draftId?: string
  initialDraft?: string
  initialTitle?: string
  initialVersion?: string | null
  initialCandidateIds?: string[]
  initialUpdatedAt?: string
  initialTone?: Tone
  initialAudience?: Audience
  candidates: Candidate[]
  labels: DraftLabels
}

function candidateBlock(candidate: Candidate) {
  return `\n\n### ${candidate.title}\n\n${candidate.summary}\n`
}

export default function DraftEditor({
  projectId,
  draftId,
  initialDraft = '',
  initialTitle,
  initialVersion = '',
  initialCandidateIds = [],
  initialUpdatedAt,
  initialTone = 'professional',
  initialAudience = 'customer',
  candidates,
  labels,
}: DraftEditorProps) {
  const [draft, setDraft] = useState(initialDraft)
  const [title, setTitle] = useState(initialTitle || labels.draftRelease)
  const [version, setVersion] = useState(initialVersion || '')
  const [currentDraftId, setCurrentDraftId] = useState(draftId)
  const [draftUpdatedAt, setDraftUpdatedAt] = useState(initialUpdatedAt)
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>(initialCandidateIds)
  const [tone, setTone] = useState<Tone>(initialTone)
  const [audience, setAudience] = useState<Audience>(initialAudience)
  const [isGenerating, setIsGenerating] = useState(false)
  const [aiMessage, setAiMessage] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const router = useRouter()

  const insertCandidate = (candidate: Candidate) => {
    if (selectedCandidateIds.includes(candidate.id)) return
    setSelectedCandidateIds((ids) => [...ids, candidate.id])
    setDraft((current) => current + candidateBlock(candidate))
  }

  const removeCandidate = (candidate: Candidate) => {
    setSelectedCandidateIds((ids) => ids.filter((id) => id !== candidate.id))
    setDraft((current) => current.replace(candidateBlock(candidate), '\n'))
  }

  const generateAIContent = async () => {
    setIsGenerating(true)
    setAiMessage(null)
    try {
      const res = await fetch('/api/ai/generate-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          draft,
          tone,
          audience,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.content) {
        setAiMessage(data?.error || labels.generateError)
        return
      }
      setDraft(data.content)
    } catch {
      setAiMessage(labels.networkError)
    } finally {
      setIsGenerating(false)
    }
  }

  const saveDraft = async () => {
    setSaveMessage(null)
    const res = await fetch(`/api/projects/${projectId}/drafts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draftId: currentDraftId,
        draftUpdatedAt,
        bodyMarkdown: draft,
        title: title.trim() || labels.draftRelease,
        version: version.trim() || undefined,
        sourceCandidateIds: selectedCandidateIds,
      }),
    })

    if (res.ok) {
      const data = await res.json()
      if (data.draftId && data.draftId !== currentDraftId) {
        setCurrentDraftId(data.draftId)
        router.replace(`/dashboard/projects/${projectId}?draft=${data.draftId}`)
        router.refresh()
      }
      if (data.updatedAt) setDraftUpdatedAt(data.updatedAt)
      setSaveMessage(labels.saved)
      setTimeout(() => setSaveMessage(null), 2000)
      return
    }

    const data = await res.json().catch(() => null)
    setSaveMessage(data?.error || labels.saveError)
  }

  const batchLabel = t(
    selectedCandidateIds.length === 1 ? labels.releaseBatch : labels.releaseBatchPlural,
    { count: selectedCandidateIds.length },
  )

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-zinc-900 p-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <label className="grid gap-1 text-xs text-white/50">
            {labels.releaseTitle}
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={160}
              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </label>
          <label className="grid gap-1 text-xs text-white/50">
            {labels.version} <span className="text-white/30">{labels.optional}</span>
            <input
              value={version}
              onChange={(event) => setVersion(event.target.value)}
              maxLength={80}
              placeholder="v1.4.0"
              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none"
            />
          </label>
        </div>
        <p className="mt-3 text-xs text-white/50">{batchLabel}</p>
      </div>

      <div className="flex flex-wrap gap-4 items-end bg-zinc-900 p-4 rounded-2xl border border-white/10">
        <div>
          <label className="text-xs text-white/50 block mb-1">{labels.tone}</label>
          <select 
            value={tone} 
            onChange={(event) => setTone(event.target.value as Tone)}
            className="bg-black border border-white/15 rounded px-3 py-1.5 text-sm"
          >
            <option value="plain">{labels.plain}</option>
            <option value="professional">{labels.professional}</option>
            <option value="friendly">{labels.friendly}</option>
            <option value="technical">{labels.technical}</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-white/50 block mb-1">{labels.audience}</label>
          <select 
            value={audience} 
            onChange={(event) => setAudience(event.target.value as Audience)}
            className="bg-black border border-white/15 rounded px-3 py-1.5 text-sm"
          >
            <option value="customer">{labels.customer}</option>
            <option value="developer">{labels.developer}</option>
            <option value="internal">{labels.internal}</option>
            <option value="support">{labels.support}</option>
          </select>
        </div>
        <button 
          type="button"
          onClick={generateAIContent} 
          disabled={isGenerating}
          className="px-5 py-2 rounded-xl bg-emerald-500 text-black font-medium hover:bg-emerald-400 text-sm disabled:opacity-50"
        >
          {isGenerating ? labels.generating : labels.rewriteAi}
        </button>
        <button type="button" onClick={saveDraft} className="px-4 py-2 rounded-xl border border-white/20 hover:bg-white/5 text-sm">
          {saveMessage === labels.saved ? labels.savedCheck : labels.saveDraft}
        </button>
        <button 
          type="button"
          onClick={() => {
            const text = draft.toLowerCase();
            const issues = [];
            if (text.includes('api key') || text.includes('secret') || text.includes('password')) issues.push(labels.gateSensitive);
            if (text.length < 50) issues.push(labels.gateTooShort);
            if (!text.includes('fixed') && !text.includes('added') && !text.includes('improved')
              && !text.includes('修复') && !text.includes('新增') && !text.includes('改进')) {
              issues.push(labels.gateSpecific);
            }
            alert(labels.gatePreviewTitle + '\n' + (issues.length ? issues.join('\n') : labels.gateLooksGood));
          }}
          className="px-3 py-2 rounded-xl border border-white/20 hover:bg-white/5 text-sm"
        >
          {labels.previewGate}
        </button>
        {aiMessage && <p role="status" className="text-xs text-red-300">{aiMessage}</p>}
        {saveMessage && saveMessage !== labels.saved && <p className="text-xs text-red-300">{saveMessage}</p>}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <h4 className="font-medium mb-3 text-sm">{labels.batchCandidates}</h4>
          <div className="space-y-2 max-h-[400px] overflow-auto pr-2">
            {candidates.length === 0 && <div className="text-xs text-white/50">{labels.noActiveCandidates}</div>}
            {candidates.map((candidate) => {
              const isSelected = selectedCandidateIds.includes(candidate.id)
              return (
                <div key={candidate.id} className={`p-3 rounded-xl border text-sm ${isSelected ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-white/10 bg-zinc-900'}`}>
                  <div className="font-medium line-clamp-1">{candidate.title}</div>
                  <div className="text-xs text-white/60 mt-1 line-clamp-2">{candidate.summary}</div>
                  {isSelected ? (
                    <button type="button" onClick={() => removeCandidate(candidate)} className="mt-2 text-[10px] text-white/60 hover:text-white">
                      {labels.removeFromRelease}
                    </button>
                  ) : (
                    <button type="button" onClick={() => insertCandidate(candidate)} className="mt-2 text-[10px] text-emerald-400 hover:text-emerald-300">
                      {labels.addToRelease}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-2">
          <MarkdownEditor 
            value={draft}
            onChange={setDraft}
            onSave={saveDraft}
          />
          <div className="mt-2 text-xs text-white/50">
            {labels.editorHint}
          </div>
        </div>
      </div>
    </div>
  )
}
