import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { StarRating } from '../../components/StarRating';
import { computeFeedbackStats } from '../../lib/feedback';
import { PlusIcon, Trash2Icon, MessageSquareIcon } from 'lucide-react';

export function ManageFeedback() {
  const {
    appointmentFeedback,
    refreshAppointmentFeedback,
    addAppointmentFeedback,
    deleteAppointmentFeedback,
    barbers
  } = useApp();

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [clientName, setClientName] = useState('');
  const [barberName, setBarberName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    void refreshAppointmentFeedback().catch((err) => {
      setError(err instanceof Error ? err.message : 'Could not load feedback.');
    });
  }, [refreshAppointmentFeedback]);

  const stats = useMemo(
    () => computeFeedbackStats(appointmentFeedback),
    [appointmentFeedback]
  );

  const handleAdd = async () => {
    if (!clientName.trim()) {
      setError('Client name is required.');
      return;
    }
    if (rating < 1 || rating > 5) {
      setError('Rating must be between 1 and 5.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const matchedBarber = barbers.find(
        (b) => b.name.toLowerCase() === barberName.trim().toLowerCase()
      );
      await addAppointmentFeedback({
        appointmentId: null,
        ownerId: null,
        clientName: clientName.trim(),
        barberId: matchedBarber?.id ?? null,
        barberName: barberName.trim() || matchedBarber?.name || null,
        rating,
        comment: comment.trim() || undefined
      });
      setClientName('');
      setBarberName('');
      setRating(5);
      setComment('');
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add feedback.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this feedback?')) return;
    try {
      await deleteAppointmentFeedback(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete feedback.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Client Feedback</h1>
          <p className="text-gray-600 mt-2">
            View ratings from completed visits. Shown on the landing page as shop average.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 text-white font-semibold rounded-lg hover:bg-amber-600">
          <PlusIcon className="h-4 w-4" />
          Add feedback
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-sm text-gray-500">Average rating</p>
          <p className="text-3xl font-bold text-amber-600 mt-1">
            {stats.totalRatings > 0 ? stats.averageRating.toFixed(1) : '—'}
          </p>
          {stats.totalRatings > 0 && (
            <StarRating value={stats.averageRating} size="sm" />
          )}
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-sm text-gray-500">Rated by</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">
            {stats.totalRatings} client{stats.totalRatings === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {showAdd && (
        <div className="mb-6 bg-white border border-amber-200 rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-gray-900">Add feedback manually</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm block">
              <span className="font-medium text-gray-700">Client name</span>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </label>
            <label className="text-sm block">
              <span className="font-medium text-gray-700">Barber (optional)</span>
              <input
                value={barberName}
                onChange={(e) => setBarberName(e.target.value)}
                list="barber-names"
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
              <datalist id="barber-names">
                {barbers.map((b) => (
                  <option key={b.id} value={b.name} />
                ))}
              </datalist>
            </label>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700 mb-1">Rating</p>
            <StarRating value={rating} interactive onChange={setRating} />
          </div>
          <label className="text-sm block">
            <span className="font-medium text-gray-700">Comment (optional)</span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleAdd()}
            className="px-4 py-2 bg-amber-500 text-white font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50">
            Save feedback
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {appointmentFeedback.length === 0 ? (
          <p className="p-8 text-center text-gray-500 text-sm">No feedback yet.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {appointmentFeedback.map((item) => (
              <div key={item.id} className="p-5 flex flex-col sm:flex-row gap-4 sm:items-start justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <p className="font-semibold text-gray-900">{item.clientName}</p>
                    <StarRating value={item.rating} size="sm" />
                    <span className="text-sm text-gray-500">{item.rating}/5</span>
                  </div>
                  {item.barberName && (
                    <p className="text-sm text-gray-500">Barber: {item.barberName}</p>
                  )}
                  {item.comment && (
                    <p className="text-sm text-gray-700 mt-2 flex gap-2">
                      <MessageSquareIcon className="h-4 w-4 shrink-0 text-gray-400 mt-0.5" />
                      {item.comment}
                    </p>
                  )}
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(item.createdAt).toLocaleString()}
                    {item.appointmentId ? ' · From completed booking' : ' · Added by admin'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  className="inline-flex items-center gap-1 text-sm text-red-600 hover:text-red-800 shrink-0">
                  <Trash2Icon className="h-4 w-4" />
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
