import { useEffect, useRef, useState } from 'react'
import { Activity, ArrowUp, Bot, Check, ChevronDown, FileText, FileUp, LayoutDashboard, MessageSquare, MoreHorizontal, Plus, Search, Send, Settings2, ShieldCheck, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { askQuestion, deleteDocument, getDocuments, uploadDocument } from './api'

const starters = ['What are the key financial trends?', 'Summarize the main risks and opportunities.', 'Compare performance across reporting periods.']
const formatSize = n => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`

export default function App() {
  const [docs, setDocs] = useState([]), [messages, setMessages] = useState([]), [query, setQuery] = useState(''), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [error, setError] = useState(''), [filter, setFilter] = useState(''), [selected, setSelected] = useState(new Set())
  const fileRef = useRef(null), bottomRef = useRef(null)
  const refresh = async () => { try { setDocs(await getDocuments()); setError('') } catch { setError('Can’t reach the API. Start the backend and database, then retry.') } }
  useEffect(() => { refresh() }, [])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy])
  const upload = async files => {
    if (!files?.length) return
    setUploading(true); setError('')
    for (const file of files) { try { await uploadDocument(file) } catch (e) { setError(e.response?.data?.detail || `Could not upload ${file.name}`) } }
    await refresh(); setUploading(false)
  }
  const remove = async doc => { try { await deleteDocument(doc.id); setDocs(v => v.filter(x => x.id !== doc.id)); setSelected(v => { const n = new Set(v); n.delete(doc.id); return n }) } catch (e) { setError(e.response?.data?.detail || 'Could not delete this document') } }
  const toggle = id => setSelected(v => { const n = new Set(v); n.has(id) ? n.delete(id) : n.add(id); return n })
  const send = async text => {
    const question = (text ?? query).trim()
    if (!question || busy) return
    setMessages(v => [...v, { role: 'user', content: question }]); setQuery(''); setBusy(true); setError('')
    try { const result = await askQuestion(question, selected.size ? [...selected] : undefined); setMessages(v => [...v, { role: 'assistant', ...result }]) }
    catch (e) { setMessages(v => [...v, { role: 'assistant', content: e.response?.data?.detail || 'I couldn’t complete that request. Check the API configuration and try again.', sources: [] }]) }
    finally { setBusy(false) }
  }
  const visible = docs.filter(d => d.filename.toLowerCase().includes(filter.toLowerCase()))
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Activity size={19}/></div><div><b>insight<span>.</span></b><small>BUSINESS INTELLIGENCE</small></div></div>
      <div className="workspace"><div className="workspace-icon">A</div><div><b>Acme Corporation</b><small>Business workspace</small></div><ChevronDown size={15}/></div>
      <div className="nav-label">WORKSPACE</div><nav><a className="nav-item"><LayoutDashboard size={17}/> Overview</a><a className="nav-item active"><MessageSquare size={17}/> AI Assistant <span className="nav-dot"/></a></nav>
      <div className="side-section"><div className="section-heading"><span>YOUR DOCUMENTS</span><button onClick={() => fileRef.current?.click()} title="Upload document"><Plus size={16}/></button></div>
        <button className="upload-mini" onClick={() => fileRef.current?.click()}><FileUp size={17}/><span>Add documents</span><span className="plus-text">+</span></button>
        <div className="side-docs">{docs.slice(0,5).map(d => <div className="side-doc" key={d.id}><FileText size={15}/><span title={d.filename}>{d.filename}</span></div>)}</div>
      </div>
      <div className="sidebar-bottom"><div className="status"><span className="status-dot"/> All systems operational</div><button className="nav-item"><Settings2 size={17}/> Settings</button><div className="profile"><div className="avatar">JD</div><div><b>Jordan Davis</b><small>Workspace admin</small></div><MoreHorizontal size={19}/></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumbs">Workspace <span>/</span> <b>AI Assistant</b></div><div className="top-actions"><span className="secure"><ShieldCheck size={15}/> Secure workspace</span><button className="help-button">?</button></div></header>
      <div className="content-grid">
        <section className="chat-column"><div className="chat-heading"><div><div className="eyebrow"><span className="live-dot"/> DOCUMENT INTELLIGENCE</div><h1>Ask your business anything.</h1><p>Get clear answers grounded in your company documents.</p></div><button className="clear-button" onClick={() => setMessages([])}><Plus size={15}/> New conversation</button></div>
          <div className="chat-area">{messages.length === 0 ? <div className="welcome"><div className="welcome-icon"><Sparkles size={21}/></div><h2>Your documents, understood.</h2><p>Ask a question and I’ll find the answer across your uploaded files.</p><div className="suggestions">{starters.map((s,i) => <button key={s} onClick={() => send(s)}><span>{['↗','◉','◫'][i]}</span>{s}<ArrowUp size={14}/></button>)}</div></div> : <div className="messages">{messages.map((m,i) => <article className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role === 'assistant' ? <Sparkles size={15}/> : 'JD'}</div><div className="message-body"><div className="message-name">{m.role === 'assistant' ? 'Insight AI' : 'You'} <span>{m.role === 'assistant' ? '· Based on your documents' : '· just now'}</span></div><div className="bubble">{m.content}</div>{m.sources?.length > 0 && <div className="sources"><b>Sources</b>{m.sources.map((s,j)=><div className="source" key={j}><FileText size={14}/><span>{s.filename}<small>Chunk {s.chunk_index + 1} · similarity {(s.score*100).toFixed(0)}%</small></span></div>)}</div>}</div></article>)}{busy && <article className="message assistant"><div className="message-avatar"><Sparkles size={15}/></div><div className="typing"><i/><i/><i/></div></article>}<div ref={bottomRef}/></div>}
          </div>
          <div className="composer-wrap"><form className="composer" onSubmit={e => {e.preventDefault();send()}}><textarea value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}} placeholder="Ask a question about your documents..." rows="1"/><button disabled={!query.trim()||busy} aria-label="Send message"><Send size={17}/></button></form><div className="composer-meta"><span><ShieldCheck size={13}/> Answers are grounded in your documents</span><span>Press <kbd>↵</kbd> to send</span></div></div>
        </section>
        <aside className="right-panel"><div className="panel-title"><div><h3>Knowledge base</h3><p>Your connected business documents</p></div><button className="icon-button" onClick={refresh} title="Refresh documents"><Activity size={17}/></button></div>
          <button className={`dropzone ${uploading?'uploading':''}`} onClick={() => fileRef.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e.dataTransfer.files)}}><div className="drop-icon">{uploading?<span className="spinner"/>:<Upload size={18}/>}</div><b>{uploading?'Processing documents…':'Upload documents'}</b><span>Drag files here or <u>browse</u></span><small>PDF, DOCX, TXT, CSV · Up to 25 MB</small></button>
          <div className="documents-header"><div><b>Documents</b><span className="count-pill">{docs.length}</span></div><button className="filter-button" title="Filter documents"><Search size={15}/><input aria-label="Filter documents" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Filter"/></button></div>
          <div className="document-list">{visible.length ? visible.map(doc=><div className="document-card" key={doc.id}><button className={`doc-check ${selected.has(doc.id)?'checked':''}`} onClick={()=>toggle(doc.id)}>{selected.has(doc.id)&&<Check size={12}/>}</button><div className={`file-icon ${doc.filename.toLowerCase().endsWith('.pdf')?'pdf':doc.filename.toLowerCase().endsWith('.csv')?'csv':''}`}><FileText size={17}/></div><div className="doc-info"><b title={doc.filename}>{doc.filename}</b><span>{formatSize(doc.size_bytes)} <i/> {doc.chunk_count} chunks</span></div><button className="delete-doc" title="Delete document" onClick={()=>remove(doc)}><Trash2 size={15}/></button></div>) : <div className="empty-docs"><FileText size={22}/><b>{filter?'No matches':'No documents yet'}</b><span>{filter?'Try another search':'Upload files to start asking questions.'}</span></div>}</div>
          {selected.size>0&&<div className="selection-note">Searching within {selected.size} selected {selected.size===1?'document':'documents'}</div>}
          <div className="privacy-card"><div><ShieldCheck size={17}/><b>Your data stays yours</b></div><p>Documents are encrypted in transit and only accessible in your workspace.</p><a>Learn about data privacy <span>↗</span></a></div>
        </aside>
      </div>
      {error&&<div className="toast" role="alert"><span>{error}</span><button onClick={()=>setError('')}><X size={16}/></button></div>}
      <footer className="footer"><span>INSIGHT BI <i/> DOCUMENT INTELLIGENCE</span><span><span className="status-dot"/> All systems operational</span></footer>
    </main>
    <input ref={fileRef} className="hidden-input" type="file" multiple accept=".pdf,.docx,.txt,.csv" onChange={e=>{upload(e.target.files);e.target.value=''}}/>
  </div>
}
