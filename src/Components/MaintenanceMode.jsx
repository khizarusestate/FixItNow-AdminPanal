/**
 * FILE: adminpanel/src/Components/MaintenanceMode.jsx
 * 
 * Maintenance mode toggle for super admin
 */

import { useState, useEffect } from 'react';
import { AlertTriangle, Power, Loader, LockKeyhole, X } from 'lucide-react';
import { apiRequest } from '../lib/api';

export default function MaintenanceMode() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [message, setMessage] = useState('App is in maintenance. Please try again later.');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [enteredPin, setEnteredPin] = useState('');
  const [pinError, setPinError] = useState('');

  // Fetch current maintenance status
  useEffect(() => {
    fetchMaintenanceStatus();
  }, []);

  const fetchMaintenanceStatus = async () => {
    try {
      setLoading(true);
      setError('');
      const result = await apiRequest('/admin/maintenance-mode', {
        method: 'GET',
      });

      if (result?.success) {
        setMaintenanceEnabled(result.data.enabled || false);
        setMessage(result.data.message || 'App is in maintenance. Please try again later.');
      }
    } catch (err) {
      console.error('Error fetching maintenance status:', err);
      setError('Failed to load maintenance status');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    setEnteredPin('');
    setPinError('');
    setPinModalOpen(true);
  };

  const handlePinSubmit = async (e) => {
    e.preventDefault();

    if (enteredPin !== '11335577') {
      setPinError('Incorrect PIN. Maintenance mode was not changed.');
      setEnteredPin('');
      return;
    }

    setPinModalOpen(false);
    setPinError('');

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const result = await apiRequest('/admin/maintenance-mode', {
        method: 'PATCH',
        body: JSON.stringify({
          enabled: !maintenanceEnabled,
          message: message,
        }),
      });

      if (result?.success) {
        setMaintenanceEnabled(!maintenanceEnabled);
        setSuccess(result.message);
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(result?.message || 'Failed to update maintenance mode');
      }
    } catch (err) {
      console.error('Error updating maintenance mode:', err);
      setError('Failed to update maintenance mode');
    } finally {
      setSaving(false);
      setEnteredPin('');
    }
  };

  const handleMessageChange = (e) => {
    setMessage(e.target.value);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader size={24} className="animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <AlertTriangle className="text-red-500" size={28} />
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Maintenance Mode</h2>
          <p className="text-sm text-slate-600">Super admin only — customer site overlay</p>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 border border-red-200">
          {error}
        </div>
      )}

      {/* Success Alert */}
      {success && (
        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700 border border-green-200">
          {success}
        </div>
      )}

      {/* Main Toggle Card */}
      <div className="rounded-xl border-2 border-red-200 bg-red-50/50 p-6 space-y-4">
        {/* Status */}
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold text-slate-900">Status</p>
            <p className="text-sm text-slate-600">
              {maintenanceEnabled
                ? "Enabled — customer site shows blur overlay"
                : "Disabled — site runs normally"}
            </p>
          </div>
          <div
            className={`px-4 py-2 rounded-full font-medium text-sm ${
              maintenanceEnabled
                ? 'bg-red-500 text-white'
                : 'bg-green-500 text-white'
            }`}
          >
            {maintenanceEnabled ? 'ACTIVE' : 'INACTIVE'}
          </div>
        </div>

        {/* Custom Message */}
        <div className="space-y-2">
          <label className="block font-medium text-slate-900">
            Maintenance Message
          </label>
          <textarea
            value={message}
            onChange={handleMessageChange}
            placeholder="Enter message users will see..."
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={3}
          />
          <p className="text-xs text-slate-500">
            This message will be shown to users when maintenance mode is enabled
          </p>
        </div>

        {/* Toggle Button */}
        <button
          onClick={handleToggle}
          disabled={saving}
          className={`w-full flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-medium text-white transition-colors ${
            maintenanceEnabled
              ? 'bg-red-600 hover:bg-red-700 disabled:bg-red-400'
              : 'bg-blue-500 hover:bg-blue-600 disabled:bg-blue-400'
          }`}
        >
          {saving ? (
            <>
              <Loader size={18} className="animate-spin" />
              Updating...
            </>
          ) : (
            <>
              <Power size={18} />
              {maintenanceEnabled ? 'Disable Maintenance' : 'Enable Maintenance'}
            </>
          )}
        </button>
      </div>

      {/* Warning Box */}
      <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 space-y-2">
        <p className="font-semibold text-yellow-900 flex items-center gap-2">
          <AlertTriangle size={18} />
          Important
        </p>
        <ul className="text-sm text-yellow-800 space-y-1 list-disc list-inside">
          <li>Admin and Super Admin panels keep working normally</li>
          <li>Customer FixItNow site blurs and shows your message above the page</li>
          <li>Scrolling is disabled on the customer site while maintenance is on</li>
          <li>Use during app updates or critical maintenance only</li>
        </ul>
      </div>

      {/* Info Box */}
      {maintenanceEnabled && (
        <div className="rounded-lg border border-red-300 bg-red-100 p-4 space-y-2">
          <p className="font-semibold text-red-900">Maintenance overlay active</p>
          <p className="text-sm text-red-800">
            The customer website is showing your maintenance message. Admin panel access is not affected.
          </p>
        </div>
      )}
      {/* Super Admin PIN Modal */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="maintenance-pin-title"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-6 py-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <LockKeyhole size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="maintenance-pin-title" className="text-lg font-bold text-slate-900">Super Admin Verification</h3>
                <p className="text-sm text-slate-500">Enter your PIN to continue</p>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                aria-label="Close PIN dialog"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-5 px-6 py-6">
              <div className="space-y-2">
                <label htmlFor="maintenance-admin-pin" className="block text-sm font-semibold text-slate-700">Admin PIN</label>
                <input
                  id="maintenance-admin-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  maxLength={8}
                  value={enteredPin}
                  onChange={(e) => {
                    setEnteredPin(e.target.value.replace(/\\D/g, '').slice(0, 8));
                    setPinError('');
                  }}
                  placeholder="Enter 8-digit PIN"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-xl tracking-[0.45em] text-slate-900 outline-none transition placeholder:text-sm placeholder:tracking-normal focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                />
                {pinError && <p className="text-sm font-medium text-red-600">{pinError}</p>}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={enteredPin.length !== 8}
                  className="flex-1 rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                >
                  Verify & Continue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
