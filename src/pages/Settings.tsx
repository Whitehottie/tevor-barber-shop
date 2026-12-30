import { useFeedback } from '../components/ActionFeedback';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../data/store';
import { AccountAvatar } from '../components/AccountAvatar';
import { ProfilePictureUpload } from '../components/ProfilePictureUpload';
import { PasswordInput } from '../components/PasswordInput';
import { roleDisplayName } from '../lib/routing';
import {
  KeyIcon,
  MailIcon,
  UserIcon,
  ShieldIcon
} from 'lucide-react';

export function Settings() {
  const { currentUser, changePassword, accountAvatar } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { success, error } = useFeedback();

  if (!currentUser) return null;

  const isBarber = currentUser.role === 'provider';
  const roleLabel = roleDisplayName(currentUser.role);
  const accountName = currentUser.name.trim() || roleLabel;
  const { url, loading: loadingAvatar, error: avatarError, retry, save: saveAvatar } = accountAvatar;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      error('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      error('New passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      error('New password must be different from your current password.');
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      success('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      error(
        err instanceof Error ? err.message : 'Could not update password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="admin-page admin-settings">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-3 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Account details</h2>
        <div className="border-b border-gray-200 pb-4">
          {saveAvatar && !loadingAvatar && !avatarError ? (
            <ProfilePictureUpload name={accountName} avatarUrl={url}
              description={isBarber
                ? 'Shown in your sidebar and when clients choose a barber.'
                : 'Shown in your sidebar. Anyone with the photo link can view it.'}
              onUpload={saveAvatar} onRemove={() => saveAvatar(null)} />
          ) : (
            <div className="flex items-center gap-4">
              <AccountAvatar name={accountName} avatarUrl={url} large />
              {avatarError ? (
                <p role="alert" className="text-sm text-slate-600">
                  {avatarError}{' '}
                  <button type="button" className="font-semibold text-amber-800 underline" onClick={retry}>Retry</button>
                </p>
              ) : (
                <p role="status" className="text-sm text-slate-600">
                  {loadingAvatar ? 'Loading profile picture…' : 'Ask the barber shop owner to link your barber profile so you can upload a photo.'}
                </p>
              )}
            </div>
          )}
        </div>
        <dl className="divide-y divide-gray-200">
          <div className="flex items-center gap-2 py-2">
            <UserIcon className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-sm font-medium text-gray-700">Name</dt>
              <dd className="break-words text-sm font-semibold text-gray-900">{currentUser.name}</dd>
            </div>
          </div>
          <div className="flex items-center gap-2 py-2">
            <MailIcon className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-sm font-medium text-gray-700">Email</dt>
              <dd className="break-words text-sm font-semibold text-gray-900">{currentUser.email}</dd>
            </div>
          </div>
          <div className="flex items-center gap-2 py-2">
            <ShieldIcon className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
            <div>
              <dt className="text-sm font-medium text-gray-700">Role</dt>
              <dd className="text-sm font-semibold text-gray-900">{roleLabel}</dd>
            </div>
          </div>
        </dl>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <KeyIcon className="h-5 w-5 text-amber-600" />
          <h2 className="text-lg font-semibold text-gray-900">Change password</h2>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label htmlFor="current-password" className="block text-sm font-medium text-gray-700 mb-1">
              Current password
            </label>
            <PasswordInput
              id="current-password"
              visibilityLabel="current password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-gray-700 mb-1">
              New password
            </label>
            <PasswordInput
              id="new-password"
              visibilityLabel="new password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <p className="text-xs text-gray-500 mt-1">At least 6 characters</p>
          </div>

          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700 mb-1">
              Confirm new password
            </label>
            <PasswordInput
              id="confirm-password"
              visibilityLabel="confirm new password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto bg-amber-500 text-white px-6 py-3 rounded-lg font-semibold hover:bg-amber-600 transition disabled:opacity-60">
            {submitting ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </div>
    </motion.div>
  );
}
