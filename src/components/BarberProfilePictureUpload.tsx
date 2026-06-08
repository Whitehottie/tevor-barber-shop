import { useRef, useState } from 'react';
import { CameraIcon, Loader2Icon, Trash2Icon } from 'lucide-react';
import { BarberAvatar } from './BarberAvatar';
import type { Barber } from '../data/types';

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface BarberProfilePictureUploadProps {
  barber: Barber;
  onUpload: (file: File) => Promise<void>;
  onRemove?: () => Promise<void>;
}

export function BarberProfilePictureUpload({
  barber,
  onUpload,
  onRemove
}: BarberProfilePictureUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Use JPG, PNG, WebP, or GIF.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image must be 2 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      await onUpload(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = async () => {
    if (!onRemove || !barber.avatarUrl) return;
    if (!window.confirm('Remove your profile picture?')) return;
    setUploading(true);
    setError('');
    try {
      await onRemove();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5 p-5 bg-gray-50 border border-gray-200 rounded-xl">
      <BarberAvatar name={barber.name} avatarUrl={barber.avatarUrl} size="lg" />
      <div className="flex-1 text-center sm:text-left">
        <h3 className="font-semibold text-gray-900">Profile picture</h3>
        <p className="text-sm text-gray-500 mt-1">
          Clients see this when they choose you during booking.
        </p>
        {error && (
          <p className="text-sm text-red-600 mt-2">{error}</p>
        )}
        <div className="flex flex-wrap gap-2 mt-3 justify-center sm:justify-start">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 text-white text-sm font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50">
            {uploading ? (
              <Loader2Icon className="h-4 w-4 animate-spin" />
            ) : (
              <CameraIcon className="h-4 w-4" />
            )}
            {barber.avatarUrl ? 'Change photo' : 'Upload photo'}
          </button>
          {barber.avatarUrl && onRemove && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleRemove()}
              className="inline-flex items-center gap-1 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50">
              <Trash2Icon className="h-4 w-4" />
              Remove
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}
