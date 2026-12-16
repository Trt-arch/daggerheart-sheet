import { useEffect, useState } from 'react';
import { chooseFile, fileBackupSupported, forgetFile, grant, listSnapshots, type FileHandle, type Snapshot } from './backup';
import './effects.css';

type Props = {
  fileName: string; fileReady: boolean; lastFileWrite: number;
  onFileChosen: (handle: FileHandle) => void; onFileGrant: () => Promise<void>; onFileForget: () => void;
  onRestore: (json: string) => void; onClose: () => void; refreshKey: number;
};
const when = (ts: number) => new Date(ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function BackupPanel({ fileName, fileReady, lastFileWrite, onFileChosen, onFileGrant, onFileForget, onRestore, onClose, refreshKey }: Props) {
  const [snaps, setSnaps] = useState<Snapshot[] | null>(null);
  const [armed, setArmed] = useState<number | null>(null);
  useEffect(() => { void listSnapshots().then(setSnaps); }, [refreshKey]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="backup-scrim" onMouseDown={onClose}>
      <div className="backup-panel" role="dialog" aria-label="Backups" onMouseDown={(e) => e.stopPropagation()}>
        <header><h2>Backups</h2><button type="button" aria-label="Close backups" onClick={onClose}>×</button></header>
        <section>
          <h3>Backup file on this computer</h3>
          {!fileBackupSupported()
            ? <p className="backup-note">This browser cannot write to a file by itself (use Chrome or Edge). Snapshots below still work, and you can use Export library any time.</p>
            : fileName
              ? <>
                <p className="backup-note">Saving to <b>{fileName}</b> a few seconds after every change{lastFileWrite ? <> · last written {when(lastFileWrite)}</> : null}.</p>
                {!fileReady && <p className="backup-warn">The browser paused file access after a restart. Click once to continue.</p>}
                <div className="backup-actions">
                  {!fileReady && <button type="button" className="primary" onClick={() => void onFileGrant()}>Allow again</button>}
                  <button type="button" onClick={async () => { const h = await chooseFile(); if (h) onFileChosen(h); }}>Change file</button>
                  <button type="button" onClick={async () => { await forgetFile(); onFileForget(); }}>Turn off</button>
                </div>
              </>
              : <>
                <p className="backup-note">Pick a file once (for example in Documents or a synced folder) and the sheet keeps it up to date on its own.</p>
                <div className="backup-actions"><button type="button" className="primary" onClick={async () => { const h = await chooseFile(); if (h) { onFileChosen(h); await grant(h); } }}>Choose backup file…</button></div>
              </>}
        </section>
        <section>
          <h3>Automatic snapshots <small>last {snaps?.length ?? 0}, kept inside this browser</small></h3>
          {snaps && snaps.length === 0 && <p className="backup-note">No snapshots yet. One is taken whenever you change something.</p>}
          <ul className="snap-list">
            {(snaps ?? []).map((s) => <li key={s.ts}>
              <span><b>{when(s.ts)}</b><small>{s.names || 'No characters'}</small></span>
              <button type="button" className={armed === s.ts ? 'danger' : ''} onClick={() => { if (armed === s.ts) { onRestore(s.json); setArmed(null); } else setArmed(s.ts); }} onBlur={() => setArmed(null)}>
                {armed === s.ts ? 'Click again to restore' : 'Restore'}</button>
            </li>)}
          </ul>
          <p className="backup-note">Restoring replaces your current library. It can be undone with Ctrl+Z right after.</p>
        </section>
      </div>
    </div>
  );
}
