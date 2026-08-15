import { useState, useEffect } from 'react'
import './App.css'

const COLOR_PRIMARY = '#111111'
const COLOR_ON_PRIMARY = '#FFFFFF'
const COLOR_SECONDARY = '#F7F6F3'
const COLOR_ACCENT = '#FDEBEC'
const COLOR_BACKGROUND = '#FFFFFF'
const COLOR_FOREGROUND = '#111111'
const COLOR_MUTED = '#787774'
const COLOR_BORDER = '#EAEAEA'
const COLOR_DESTRUCTIVE = '#9F2F2D'

const FONT_PRIMARY = "'SF Pro Display', 'Geist Sans', 'Helvetica Neue', 'Switzer', sans-serif"
const FONT_MONO = "'Geist Mono', 'SF Mono', 'JetBrains Mono', monospace"

const TYPING_DOTS = ['dot', 'dot', 'dot', 'dot']

function App() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const sendMessage = async () => {
    if (!input.trim()) return
    setMessages((prev) => [...prev, { role: 'user', content: input }])
    setInput('')
    setLoading(true)
    try {
      setMessages((prev) => [...prev, { role: 'assistant', content: '', typing: true }])
      const res = await fetch('http://localhost:8000/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: input, repo_id: 'test-repo' }),
      })
      const data = await res.json()
      setMessages((prev) => {
        const newMessages = [...prev]
        const typingIdx = newMessages.findIndex(m => m.typing)
        if (typingIdx >= 0) {
          newMessages.splice(typingIdx, 1)
        }
        newMessages.push({ role: 'assistant', content: data.answer, citations: data.citations })
        return newMessages
      })
    } catch (e) {
      setMessages((prev) => {
        const typingIdx = prev.findIndex(m => m.typing)
        if (typingIdx >= 0) {
          const newMessages = prev.filter((_, i) => i !== typingIdx)
          return [...newMessages, { role: 'assistant', content: 'Error: ' + (e.message || e) }]
        }
        return [...prev, { role: 'assistant', content: 'Error: ' + (e.message || e) }]
      })
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="chat-app" style={{ color: COLOR_FOREGROUND, fontFamily: FONT_PRIMARY, backgroundColor: COLOR_BACKGROUND }}>
      <div className="chat-header" style={{
        backgroundColor: COLOR_PRIMARY, color: COLOR_ON_PRIMARY, padding: '24px 24px 20px', borderBottom: `1px solid ${COLOR_BORDER}`, height: '64px', display: 'flex', alignItems: 'center', gap: '12px', maxWidth: 'calc(100% - 48px)', margin: '0 auto'
      }}>
        <span className="logo" style={{ fontFamily: FONT_PRIMARY, fontSize: '18px', fontWeight: 600, letterSpacing: '-0.02em' }}>
          CodeCouncil
        </span>
      </div>

      <div className="chat-messages" role="main" style={{
        flex: '1', padding: '32px 24px', maxHeight: 'calc(100vh - 240px)', overflowY: 'auto', gap: '24px', maxWidth: 'calc(100% - 48px)', margin: '0 auto', fontFamily: FONT_PRIMARY
      }}>
        {messages.map((msg, i) => (
          <div key={i} className={msg.role + '-message'} style={{
            display: 'flex', gap: '12px', alignItems: 'flex-start'
          }}>
            <span className="avatar" style={{
              width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '13px', minWidth: '32px', minHeight: '32px', fontFamily: FONT_MONO, color: COLOR_FOREGROUND
            }}>
              {msg.role[0]}
            </span>
            <div className="bubble" style={{
              background: msg.role === 'user' ? COLOR_ACCENT : COLOR_SECONDARY,
              color: msg.role === 'user' ? COLOR_ON_PRIMARY : COLOR_FOREGROUND,
              padding: '16px 20px',
              borderRadius: '12px 12px 4px 12px',
              maxWidth: 'calc(100% - 64px)',
              fontFamily: msg.role === 'user' ? FONT_MONO : FONT_PRIMARY,
              lineHeight: '1.6',
              fontSize: '14px'
            }}>
              {msg.typing ? (
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center', marginBottom: '8px' }}>
                  {Array.from({length: 4}, (_, i) => (
                    <svg key={i} width="8" height="8" style={{ display: 'block', borderRadius: '50%', background: COLOR_MUTED, animation: 'typing-pulse 1.4s ease-in-out infinite' }}>
                      <circle cx="4" cy="4" r="4" fill="currentColor" />
                    </svg>
                  ))}
                </div>
              ) : (
                <div dangerouslySetInnerHTML={{ __html: msg.content }} />
              )}
              {msg.citations && msg.citations.length > 0 && (
                <div className="citations" style={{ marginTop: '8px', fontSize: '12px', color: COLOR_MUTED, fontFamily: FONT_MONO }}>
                  {msg.citations.map((c, j) => (
                    <div key={j} className="citation" style={{ marginBottom: '4px' }}>
                      <a href={`file://${c.file}`} target="_blank" style={{ color: COLOR_DESTRUCTIVE, textDecoration: 'none', fontFamily: FONT_MONO }}>
                        {c.file}:{c.line_start}-{c.line_end}
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="chat-input" style={{
        padding: '20px', background: COLOR_SECONDARY, borderTop: `1px solid ${COLOR_BORDER}`, display: 'flex', gap: '12px', alignItems: 'center'
      }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about your code..."
          disabled={loading}
          style={{
            flex: '1', background: COLOR_BACKGROUND, color: COLOR_FOREGROUND, border: 'none', padding: '12px 16px', borderRadius: '20px', fontSize: '14px', fontFamily: FONT_PRIMARY, outline: 'none'
          }}
          onFocus={(e) => { e.target.style.boxShadow = '0 0 0 3px rgba(17, 17, 17, 0.15)' }}
          onBlur={(e) => e.target.style.boxShadow = 'none'}
          onKeyDown={handleKeyDown}
        />
        <button onClick={sendMessage} disabled={loading}
          style={{
            background: COLOR_PRIMARY, color: COLOR_ON_PRIMARY, border: 'none', padding: '0 24px', borderRadius: '6px', fontSize: '14px', fontWeight: 500, fontFamily: FONT_PRIMARY, cursor: loading ? 'not-allowed' : 'pointer', transition: 'background 0.2s'
          }}>
          {loading ? 'Sending...' : 'Send'}
        </button>
      </div>
    </div>
  )
}

export default App