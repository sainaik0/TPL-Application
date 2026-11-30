import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import Header from '../../components/common/Header';
import Loader from '../../components/common/Loader';
import { tournamentService } from '../../services/tournamentService';
import { formatDateRange } from '../../utils/formatters';

const STATUS_BADGE = {
  Ongoing: 'bg-[#E2F0E8] text-[#1A5E3B]',
  Draft: 'bg-[#EEF0EB] text-[#4A524D]',
  Completed: 'bg-[#E5EFF8] text-[#26619C]',
};

const FORMAT_OVERS = {
  T20: 20,
  T10: 10,
  ODI: 50,
};

const INITIAL_FORM = {
  name: '',
  format: 'T20',
  oversPerInnings: 20,
  startDate: '',
  endDate: '',
  status: 'Ongoing',
};

export default function Tournaments() {
  const { tournamentSubtitle, liveMatch, refreshHeader } = useOutletContext();
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadTournaments = useCallback(async () => {
    try {
      const res = await tournamentService.list();
      setTournaments(res.tournaments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTournaments();
  }, [loadTournaments]);

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setEditingId(null);
  };

  const handleEdit = (t) => {
    setEditingId(t.id);
    setForm({
      name: t.name,
      format: t.format,
      oversPerInnings: t.overs_per_innings,
      startDate: String(t.start_date).slice(0, 10),
      endDate: String(t.end_date).slice(0, 10),
      status: t.status,
    });
    setError('');
    setMessage('');
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Delete tournament "${t.name}" and all its teams & matches?`)) return;
    setError('');
    setMessage('');
    try {
      await tournamentService.remove(t.id);
      if (editingId === t.id) resetForm();
      await loadTournaments();
      await refreshHeader();
      setMessage('Tournament deleted.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        name: form.name,
        format: form.format,
        oversPerInnings: Number(form.oversPerInnings) || FORMAT_OVERS[form.format] || 20,
        startDate: form.startDate,
        endDate: form.endDate,
        status: form.status,
      };
      if (editingId) {
        await tournamentService.update(editingId, payload);
        setMessage('Tournament updated.');
      } else {
        await tournamentService.create(payload);
        setMessage('Tournament created.');
      }
      resetForm();
      await loadTournaments();
      await refreshHeader();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Header
        subtitle={tournamentSubtitle}
        title="TOURNAMENT MANAGEMENT"
        liveMatch={liveMatch}
      />

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCE7E6] text-[#9E241E] text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#E2F0E8] text-[#1A5E3B] text-sm font-medium">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List Card */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5E7E1] p-6">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
            ALL TOURNAMENTS
          </h2>

          {loading ? (
            <Loader />
          ) : !tournaments.length ? (
            <p className="text-sm text-[#6B776E] py-10 text-center">
              No tournaments yet. Create your first tournament using the form on the right.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEF0EB] text-[11px] font-semibold uppercase tracking-wider text-[#6E7A72]">
                    <th className="py-3 pr-4">NAME</th>
                    <th className="py-3 px-3">FORMAT</th>
                    <th className="py-3 px-3">DATES</th>
                    <th className="py-3 px-3">STATUS</th>
                    <th className="py-3 pl-3 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3EE] text-sm">
                  {tournaments.map((t) => (
                    <tr key={t.id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3.5 pr-4 font-semibold text-[#141C17]">{t.name}</td>
                      <td className="py-3.5 px-3 text-[#46524B]">
                        {t.format}
                        {t.format === 'Custom' ? ` (${t.overs_per_innings} ov)` : ''}
                      </td>
                      <td className="py-3.5 px-3 text-[#46524B] whitespace-nowrap">
                        {formatDateRange(t.start_date, t.end_date)}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${
                            STATUS_BADGE[t.status] || STATUS_BADGE.Draft
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(t)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] text-xs font-medium text-[#2A352F] hover:bg-[#F3F5F1] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8DDD8] text-xs font-medium text-[#2A352F] hover:bg-[#FCE7E6] hover:text-[#B92D26] hover:border-[#F5C2BF] cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E5E7E1] p-6">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#141C17] mb-4">
            {editingId ? 'EDIT TOURNAMENT' : 'NEW TOURNAMENT'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Tournament name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. TPL Season 1"
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Overs format
              </label>
              <select
                value={form.format}
                onChange={(e) => {
                  const fmt = e.target.value;
                  setForm((p) => ({
                    ...p,
                    format: fmt,
                    oversPerInnings: FORMAT_OVERS[fmt] || p.oversPerInnings,
                  }));
                }}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              >
                <option value="T20">T20 · 20 overs</option>
                <option value="T10">T10 · 10 overs</option>
                <option value="ODI">ODI · 50 overs</option>
                <option value="Custom">Custom overs</option>
              </select>
            </div>

            {form.format === 'Custom' && (
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Overs per innings
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  required
                  value={form.oversPerInnings}
                  onChange={(e) => setForm((p) => ({ ...p, oversPerInnings: e.target.value }))}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Start date
                </label>
                <input
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  End date
                </label>
                <input
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#165336]"
              >
                <option value="Ongoing">Ongoing</option>
                <option value="Draft">Draft</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-xl transition-colors cursor-pointer"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                  ? 'Update tournament'
                  : 'Create tournament'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-3 rounded-xl border border-[#D8DDD8] text-sm font-medium text-[#36423A] hover:bg-[#F3F5F1] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
