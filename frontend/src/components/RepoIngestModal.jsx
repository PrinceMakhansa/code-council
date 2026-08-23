import { useState } from 'react';
import { GithubLogo, FolderSimple } from '@phosphor-icons/react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import { Button } from '@astryxdesign/core/Button';
import { ingestRepository } from '../services/api';
import MagneticButton from './MagneticButton';

export default function RepoIngestModal({ isOpen, onClose, onRepoIngested }) {
  const [sourceType, setSourceType] = useState('github');
  const [inputPath, setInputPath] = useState('');
  const [customRepoId, setCustomRepoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!inputPath.trim()) {
      setError('Provide a GitHub URL or directory path.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      let derivedRepoId = customRepoId.trim();
      if (!derivedRepoId) {
        const cleaned = inputPath.trim().replace(/\/+$/, '').replace(/\.git$/, '');
        const parts = cleaned.split('/');
        derivedRepoId = parts[parts.length - 1] || 'repo';
      }

      const res = await ingestRepository(inputPath.trim(), derivedRepoId);
      setSuccessMsg(`Indexed ${res.chunks || 0} chunks for ${res.repo_id}`);
      onRepoIngested(res.repo_id);
      setTimeout(() => {
        onClose();
        setSuccessMsg('');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to ingest repository.');
    } finally {
      setLoading(false);
    }
  };

  const requestClose = (open) => {
    if (!open) onClose();
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={requestClose} purpose="form">
      <DialogHeader
        title="Connect repository"
        subtitle="Index code chunks into the vector store"
        onOpenChange={requestClose}
      />
      <form onSubmit={handleIngest} style={{ display: 'grid', gap: 14 }}>
        <SegmentedControl
          value={sourceType}
          onChange={setSourceType}
          isDisabled={loading}
          label="Source type"
        >
          <SegmentedControlItem value="github" label="GitHub URL" />
          <SegmentedControlItem value="local" label="Local path" />
        </SegmentedControl>

        <TextInput
          id="modal-repo-path"
          label={sourceType === 'github' ? 'Repository URL' : 'Folder path'}
          value={inputPath}
          onChange={(value) => setInputPath(value)}
          placeholder={sourceType === 'github' ? 'https://github.com/pallets/flask' : 'D:/projects/my-repo'}
          isDisabled={loading}
        />

        <TextInput
          id="modal-repo-id"
          label="Identifier"
          value={customRepoId}
          onChange={(value) => setCustomRepoId(value)}
          placeholder="Optional, derived from the path"
          isDisabled={loading}
        />

        {error && <div className="inline-msg err" role="alert">{error}</div>}
        {successMsg && <div className="inline-msg ok" role="status">{successMsg}</div>}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <Button variant="ghost" label="Cancel" onClick={onClose} isDisabled={loading} />
          <MagneticButton className="magnetic-submit">
            <Button
              type="submit"
              variant="primary"
              isDisabled={loading}
              icon={
                sourceType === 'github'
                  ? <GithubLogo size={13} weight="regular" />
                  : <FolderSimple size={13} weight="regular" />
              }
              label={loading ? (sourceType === 'github' ? 'Cloning' : 'Indexing') : 'Index'}
            />
          </MagneticButton>
        </div>
      </form>
    </Dialog>
  );
}
