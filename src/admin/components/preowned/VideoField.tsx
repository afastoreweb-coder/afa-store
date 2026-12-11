import { useRef, useState } from 'react'
import { RefreshCw, Trash2, Video } from 'lucide-react'
import { VIDEO_ACCEPT, videoProblem } from '../../services/preOwnedService'

interface Props {
  /** The video to preview: an uploaded URL or a local object URL for a file chosen but not saved yet. null = no video. */
  src: string | null
  /** Called with a valid file the admin picked (upload or replace). */
  onPick: (file: File) => void
  onRemove: () => void
  /** Optional message from the parent form (e.g. validation on save). */
  error?: string
  disabled?: boolean
}

/** Optional product video input for Pre-Owned phones: choose, preview, replace, remove. Nothing is uploaded here. */
export default function VideoField({ src, onPick, onRemove, error, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')

  const choose = (files: FileList | null) => {
    const f = files?.[0]
    if (fileRef.current) fileRef.current.value = ''
    if (!f) return
    const issue = videoProblem(f)
    setProblem(issue ?? '')
    if (!issue) onPick(f)
  }

  return (
    <div className="adm-video">
      {src ? (
        <>
          <video src={src} controls preload="metadata" playsInline />
          <div className="adm-video-actions">
            <button type="button" className="adm-link-btn" disabled={disabled} onClick={() => fileRef.current?.click()}><RefreshCw size={16} /> Replace video</button>
            <button type="button" className="adm-link-btn" disabled={disabled} onClick={() => { setProblem(''); onRemove() }}><Trash2 size={16} /> Remove video</button>
          </div>
        </>
      ) : (
        <button type="button" className="adm-image-add" disabled={disabled} onClick={() => fileRef.current?.click()}><Video size={22} /><span>Upload video</span></button>
      )}
      <input ref={fileRef} type="file" accept={VIDEO_ACCEPT} hidden onChange={(e) => choose(e.target.files)} />
      <p className="adm-form-hint">Optional. MP4, WebM or MOV up to 50 MB (MP4 plays on every device). It uploads when you save.</p>
      {(problem || error) && <p className="adm-field-error" role="alert">{problem || error}</p>}
    </div>
  )
}
