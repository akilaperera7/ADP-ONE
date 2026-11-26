export function WorkspaceLoading(){
 return <div className="workspace-loading" role="status" aria-label="Loading your workspace" aria-busy="true">
  <span className="sr-only">Loading your workspace…</span>
  <div className="du-skeleton loading-heading" aria-hidden="true"/>
  <div className="summary-strip" aria-hidden="true">{Array.from({length:4},(_,i)=><div key={i} className="du-skeleton loading-summary"/>)}</div>
  <div className="today-grid" aria-hidden="true"><div className="du-skeleton loading-panel"/><div className="du-skeleton loading-panel"/></div>
 </div>;
}
