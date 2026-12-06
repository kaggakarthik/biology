import React, { useEffect, useState } from 'react';
import { LogOut, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserProfile } from '../types/ecogrow';

interface SettingsPageProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function SettingsPage({ onNotify }: SettingsPageProps) {
  const { profile, user, apiFetch, refreshProfile, signOut } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('');
  const [institution, setInstitution] = useState('');
  const [preferredUnit, setPreferredUnit] = useState<'metric' | 'imperial'>('metric');
  const [defaultBatchSize, setDefaultBatchSize] = useState(50);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setRole(profile.role);
      setInstitution(profile.institution);
      setPreferredUnit(profile.preferredUnit);
      setDefaultBatchSize(profile.defaultBatchSize);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch<{ profile: UserProfile }>('/api/user/profile', {
        method: 'PUT',
        body: JSON.stringify({
          displayName,
          role,
          institution,
          preferredUnit,
          defaultBatchSize: Number(defaultBatchSize),
        }),
      });
      await refreshProfile();
      onNotify('success', 'Researcher settings saved to Cloud SQL.');
    } catch (err: any) {
      onNotify('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Researcher Profile & Laboratory Preferences
        </h2>
        <p className="text-sm text-slate-500">
          Configure your researcher identity, institutional attribution for reports, and default fabrication parameters
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Account Email</label>
            <input
              type="email"
              disabled
              value={user?.email || profile?.email || ''}
              className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Engineering Role</label>
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Institution / Lab Name</label>
            <input
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Measurement Units</label>
            <select
              value={preferredUnit}
              onChange={(e) => setPreferredUnit(e.target.value as 'metric' | 'imperial')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              <option value="metric">Metric (mm, g, kg, kPa)</option>
              <option value="imperial">Imperial (in, oz, lb, psi)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Default Batch Size (pots)</label>
            <input
              type="number"
              min={1}
              max={10000}
              value={defaultBatchSize}
              onChange={(e) => setDefaultBatchSize(Number(e.target.value) || 50)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
