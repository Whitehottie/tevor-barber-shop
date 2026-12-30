import { useFeedback } from './ActionFeedback';
import { useRef, useState } from 'react';
import { CameraIcon, Loader2Icon, Trash2Icon } from 'lucide-react';
import { AccountAvatar } from './AccountAvatar';
import { AVATAR_MIME_TYPES, validateAvatar } from '../lib/avatar';

interface ProfilePictureUploadProps {
  name: string;
  avatarUrl?: string | null;
  description: string;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
}

export function ProfilePictureUpload({
  name,
  avatarUrl,
  description,
  onUpload,
  onRemove
}: ProfilePictureUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { success, error, confirmAction } = useFeedback();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      validateAvatar(file);
      await onUpload(file);
      success('Profile picture updated.');
    } catch (err) {
      error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = () => {
    if (!avatarUrl) return;
    confirmAction({
      title: 'Remove profile picture?',
      message: 'Your profile picture will show your initials.',
      label: 'Remove photo',
      action: onRemove,
      success: 'Profile picture removed.'
    });
  };

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <AccountAvatar name={name} avatarUrl={avatarUrl} large />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold text-gray-900">Profile picture</h3>
        <p className="text-sm text-gray-500 mt-1">
          {description}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-10 items-center gap-2 px-4 py-2 bg-amber-400 text-slate-950 text-sm font-semibold rounded-lg hover:bg-amber-500 disabled:opacity-50">
            {uploading ? (
              <Loader2Icon className="h-4 w-4 animate-spin" />
            ) : (
              <CameraIcon className="h-4 w-4" />
            )}
            {avatarUrl ? 'Change photo' : 'Upload photo'}
          </button>
          {avatarUrl && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleRemove()}
              className="inline-flex min-h-10 items-center gap-1 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50">
              <Trash2Icon className="h-4 w-4" />
              Remove
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          aria-label="Choose a profile picture"
          accept={AVATAR_MIME_TYPES.join(',')}
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}
