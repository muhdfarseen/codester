/* ================================================================
   EditorTabs — VS Code style tab bar
   ================================================================ */

import { useEditorStore } from '../stores/editorStore'
import { IconX } from './Icons'
import './EditorTabs.css'

export default function EditorTabs(): JSX.Element {
  const { openFiles, activeFilePath, setActiveFile, closeFile, saveFile } = useEditorStore()

  const handleClose = (e: React.MouseEvent, path: string) => {
    e.stopPropagation()
    closeFile(path)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') {
      e.preventDefault()
      if (activeFilePath) saveFile(activeFilePath)
    }
  }

  if (openFiles.length === 0) return <div className="editor-tabs empty" />

  return (
    <div className="editor-tabs" onKeyDown={handleKeyDown} tabIndex={0} id="editor-tabs">
      <div className="tabs-list">
        {openFiles.map((file) => (
          <div
            key={file.path}
            className={`tab ${activeFilePath === file.path ? 'active' : ''}`}
            onClick={() => setActiveFile(file.path)}
            title={file.path}
          >
            <span className="tab-name">
              {file.isDirty && <span className="tab-dirty" />}
              {file.name}
            </span>
            <button className="tab-close" onClick={(e) => handleClose(e, file.path)}>
              <IconX size={10} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
