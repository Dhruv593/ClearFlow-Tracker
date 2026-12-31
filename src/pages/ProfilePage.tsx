import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  Download,
  FileText,
  LogOut,
  Mail,
  Monitor,
  Moon,
  PiggyBank,
  ShieldCheck,
  Sun,
  Target,
  Trash2,
  User,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { ThemeMode, useTheme } from '../context/ThemeContext';
import {
  ALLOWED_CURRENCIES,
  CURRENCY_META,
  filterNumericDraft,
  isAllowedNumericKey,
  parseStrictAmount,
  validateDisplayName,
  VALIDATION_LIMITS,
} from '../domain/validation';
import { CurrencyCode, DateFormatOption, RoutePath, TransactionType } from '../types/finance';
import { DATE_FORMAT_OPTIONS, formatCurrency, getCurrencySymbol } from '../utils/format';

interface ProfilePageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

type ProfileFieldErrors = Partial<Record<'displayName' | 'monthlyIncomeGoal', string>>;

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const {
    user,
    profile,
    currency,
    dateFormat,
    setDateFormat,
    updateProfile,
    signOut,
    exportAccountBackup,
    deleteAllData,
    deleteAccount,
  } = useFinance();
  const { theme, setTheme } = useTheme();
  const { showAlert } = useNotchAlert();

  const [displayName, setDisplayName] = useState('');
  const [monthlyIncomeGoal, setMonthlyIncomeGoal] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingCurrency, setSavingCurrency] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'data' | 'account' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || user?.displayName || '');
      setMonthlyIncomeGoal(
        profile.monthlyIncomeGoal !== undefined && profile.monthlyIncomeGoal > 0
          ? String(profile.monthlyIncomeGoal)
          : ''
      );
      setFieldErrors({});
    } else if (user) {
      setDisplayName(user.displayName || '');
    }
  }, [profile, user]);

  const handleCurrencyChange = async (next: CurrencyCode) => {
    if (next === currency) return;
    setSavingCurrency(true);
    try {
      await updateProfile({
        displayName: (profile?.displayName || user?.displayName || 'Personal account').trim(),
        currency: next,
        phone: profile?.phone ?? '',
        country: profile?.country ?? '',
        occupation: profile?.occupation ?? '',
        bio: profile?.bio ?? '',
        monthlyIncomeGoal: profile?.monthlyIncomeGoal ?? null,
        monthlyInitialSaving: profile?.monthlyInitialSaving ?? null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update currency.';
      showAlert({
        tone: 'error',
        title: 'Could not update currency',
        description: msg,
      });
    } finally {
      setSavingCurrency(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errors: ProfileFieldErrors = {};
    let cleanName = '';
    let parsedGoal: number | null = null;

    try {
      cleanName = validateDisplayName(displayName);
    } catch (err) {
      errors.displayName = err instanceof Error ? err.message : 'Enter a valid full name.';
    }

    const trimmedGoal = monthlyIncomeGoal.trim();
    if (trimmedGoal) {
      try {
        parsedGoal = parseStrictAmount(trimmedGoal, {
          allowZero: true,
          label: 'Monthly income goal',
        });
      } catch (err) {
        errors.monthlyIncomeGoal =
          err instanceof Error ? err.message : 'Enter a valid income target.';
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      showAlert({
        tone: 'error',
        title: 'Check account fields',
        description: Object.values(errors)[0] ?? 'Please fix the highlighted fields.',
      });
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        displayName: cleanName,
        currency,
        phone: profile?.phone ?? '',
        country: profile?.country ?? '',
        occupation: profile?.occupation ?? '',
        bio: profile?.bio ?? '',
        monthlyIncomeGoal: parsedGoal,
        monthlyInitialSaving: profile?.monthlyInitialSaving ?? null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save changes.';
      showAlert({
        tone: 'error',
        title: 'Could not save changes',
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      onNavigate('home');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign out.';
      showAlert({
        tone: 'error',
        title: 'Sign out failed',
        description: msg,
      });
    } finally {
      setSigningOut(false);
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      await exportAccountBackup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to export backup.';
      showAlert({
        tone: 'error',
        title: 'Export failed',
        description: msg,
      });
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmMode) return;
    setDeleting(true);
    try {
      if (confirmMode === 'data') {
        await deleteAllData();
        setConfirmMode(null);
      } else {
        await deleteAccount();
        setConfirmMode(null);
        onNavigate('home');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      let msg = 'The operation could not be completed. Please try again.';
      if (raw.includes('popup-closed-by-user')) {
        msg = 'Verification was cancelled. No data was deleted.';
      } else if (raw.includes('popup-blocked')) {
        msg = 'Popup was blocked by your browser. Please allow popups and try again.';
      } else if (raw.includes('requires-recent-login')) {
        msg = 'Please sign in again to verify your identity before deleting your account.';
      } else if (raw.includes('network-request-failed')) {
        msg = 'Network error. Check your connection and try again.';
      } else if (raw && !raw.includes('auth/') && !raw.includes('Firebase:')) {
        msg = raw;
      }
      showAlert({
        tone: 'error',
        title: confirmMode === 'data' ? 'Could not delete data' : 'Could not delete account',
        description: msg,
      });
    } finally {
      setDeleting(false);
    }
  };

  const baselineName = profile?.displayName || user?.displayName || '';
  const baselineGoal =
    profile?.monthlyIncomeGoal !== undefined && profile.monthlyIncomeGoal > 0
      ? String(profile.monthlyIncomeGoal)
      : '';

  const isDirty = displayName !== baselineName || monthlyIncomeGoal !== baselineGoal;

  const handleReset = () => {
    setDisplayName(baselineName);
    setMonthlyIncomeGoal(baselineGoal);
    setFieldErrors({});
  };

  const memberSince = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Recently joined';

  const symbol = getCurrencySymbol(currency);
  const currentReserve = profile?.monthlyInitialSaving ?? 0;

  return (
    <AppShell activeRoute="profile" onNavigate={onNavigate}>
      {/* Desktop Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Profile &amp; settings</h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Manage your display preferences, account goals, and data backup.
          </p>
        </div>
      </header>

      {/* Mobile Heading */}
      <div className="lg:hidden flex items-center justify-between gap-2">
        <h1 className="font-headline text-headline-md text-on-surface">Profile &amp; settings</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Left: Account Summary Card */}
        <section
          aria-label="Account summary"
          className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-md p-4 sm:p-5 flex flex-col gap-4"
        >
          <div className="flex items-center gap-3.5">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName || user.displayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border border-outline-variant shrink-0"
              />
            ) : (
              <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-95 text-primary shrink-0">
                <User className="w-6 h-6" aria-hidden="true" />
              </span>
            )}

            <div className="min-w-0 flex flex-col gap-0.5">
              <h2 className="font-headline text-title-lg text-on-surface truncate">
                {profile?.displayName || user?.displayName || 'Personal account'}
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant truncate">
                {user?.email}
              </p>
              {user?.emailVerified && (
                <span className="inline-flex self-start items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-body text-label-sm">
                  <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Verified</span>
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-outline-variant pt-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5 text-on-surface-variant font-body text-body-sm">
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{user?.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-on-surface-variant font-body text-body-sm">
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Member since {memberSince}</span>
            </div>
            <div className="flex items-center gap-2.5 text-on-surface-variant font-body text-body-sm">
              <ShieldCheck className="w-4 h-4 shrink-0 text-success" aria-hidden="true" />
              <span>Private to your account</span>
            </div>
          </div>

          <div className="border-t border-outline-variant pt-3.5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onNavigate('statement')}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface hover:text-primary hover:border-primary/40 hover:bg-primary-95/50 font-body text-label-sm transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="truncate">Open monthly statement (PDF / CSV)</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={signingOut}
              onClick={() => {
                void handleSignOut();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded bg-error-container/60 text-on-error-container font-body text-label-lg hover:bg-error-container transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
            </button>
          </div>
        </section>

        {/* Right Column: Auto-save Preferences, Compact Account & Goals, Data & Privacy */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Preferences (Saves automatically) */}
          <section
            aria-label="Preferences"
            className="bg-surface-container-lowest border border-outline-variant rounded-md p-4 sm:p-5 flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-headline text-title-lg text-on-surface">Preferences</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Applied immediately across your dashboard, budgets, and statements.
                </p>
              </div>
              <span className="font-body text-[12px] font-medium text-success whitespace-nowrap">
                Saves automatically
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {/* Currency Preference */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Default currency
                </span>
                <select
                  value={currency}
                  disabled={savingCurrency}
                  onChange={(e) => {
                    void handleCurrencyChange(e.target.value as CurrencyCode);
                  }}
                  className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none disabled:opacity-60 cursor-pointer"
                >
                  {ALLOWED_CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_META[code].label}
                    </option>
                  ))}
                </select>
              </label>

              {/* Date Format Preference */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Date format
                </span>
                <select
                  value={dateFormat}
                  onChange={(e) => {
                    const next = e.target.value as DateFormatOption;
                    setDateFormat(next);
                    showAlert({
                      tone: 'success',
                      title: 'Date format updated',
                      description: `Dates now display as ${next}`,
                    });
                  }}
                  className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
                >
                  {DATE_FORMAT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} ({opt.example})
                    </option>
                  ))}
                </select>
              </label>

              {/* Appearance / Theme Preference */}
              <div className="flex flex-col gap-gutter-xs sm:col-span-2">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Appearance
                </span>
                <div
                  role="group"
                  aria-label="Appearance"
                  className="inline-flex w-full sm:w-auto self-start p-1 rounded bg-surface-container-low border border-outline-variant"
                >
                  {(
                    [
                      { value: 'light', label: 'Light', icon: Sun },
                      { value: 'dark', label: 'Dark', icon: Moon },
                      { value: 'system', label: 'System', icon: Monitor },
                    ] as Array<{ value: ThemeMode; label: string; icon: typeof Sun }>
                  ).map(({ value, label, icon: Icon }) => {
                    const active = theme === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(value)}
                        className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Compact Account & Goals */}
          <form
            onSubmit={(e) => {
              void handleSubmit(e);
            }}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded-md p-4 sm:p-5 flex flex-col gap-3.5"
          >
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-lg text-on-surface">Account &amp; goals</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Keep your display name and optional monthly income target up to date.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {/* Full Name */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Full name <span className="text-error">*</span>
                </span>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, displayName: undefined }));
                  }}
                  placeholder="Your full name"
                  disabled={saving}
                  aria-invalid={Boolean(fieldErrors.displayName)}
                  className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                    fieldErrors.displayName
                      ? 'border-error focus:border-error focus:ring-error-container'
                      : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                  }`}
                />
                {fieldErrors.displayName && (
                  <span role="alert" className="font-body text-label-sm text-error">
                    {fieldErrors.displayName}
                  </span>
                )}
              </label>

              {/* Monthly Income Goal */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-on-surface-variant inline-flex items-center gap-1">
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Monthly income goal ({currency})</span>
                </span>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-on-surface-variant font-body text-body-md pointer-events-none">
                    {symbol}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    value={monthlyIncomeGoal}
                    onKeyDown={(e) => {
                      if (
                        !isAllowedNumericKey(e.key, monthlyIncomeGoal, {
                          allowDecimal: true,
                          ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                        })
                      ) {
                        e.preventDefault();
                        setFieldErrors((prev) => ({
                          ...prev,
                          monthlyIncomeGoal: 'Monthly income goal accepts numbers only.',
                        }));
                      }
                    }}
                    onChange={(e) => {
                      const filtered = filterNumericDraft(e.target.value, {
                        allowDecimal: true,
                        maxDecimals: 2,
                        maxIntegerDigits: 9,
                        label: 'Monthly income goal',
                      });
                      setMonthlyIncomeGoal(filtered.value);
                      setFieldErrors((prev) => ({
                        ...prev,
                        monthlyIncomeGoal: filtered.error,
                      }));
                    }}
                    placeholder="Optional target"
                    disabled={saving}
                    aria-invalid={Boolean(fieldErrors.monthlyIncomeGoal)}
                    className={`w-full pl-8 pr-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface tabular-nums placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                      fieldErrors.monthlyIncomeGoal
                        ? 'border-error focus:border-error focus:ring-error-container'
                        : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                    }`}
                  />
                </div>
                {fieldErrors.monthlyIncomeGoal && (
                  <span role="alert" className="font-body text-label-sm text-error">
                    {fieldErrors.monthlyIncomeGoal}
                  </span>
                )}
              </label>
            </div>

            {/* Single-source-of-truth link for Saving Reserve */}
            <div className="rounded border border-outline-variant bg-surface-container-low/50 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <PiggyBank className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                <span className="font-body text-body-sm text-on-surface truncate tabular-nums">
                  Monthly saving reserve:{' '}
                  <strong className="font-medium">
                    {currentReserve > 0
                      ? formatCurrency(currentReserve, false, currency)
                      : 'Not set'}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="inline-flex items-center gap-1 font-body text-label-sm text-primary hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>Edit on Overview</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {isDirty && (
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                <p className="font-body text-body-sm text-warning font-medium">
                  You have unsaved changes.
                </p>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleReset}
                    className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-md py-2 rounded bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-body text-label-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Discard
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-lg py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </div>
            )}
          </form>

          {/* Data & Privacy Controls */}
          <section
            aria-label="Data and privacy"
            className="bg-surface-container-lowest border border-outline-variant rounded-md p-4 sm:p-5 flex flex-col gap-3"
          >
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-lg text-on-surface">Data &amp; privacy</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Export a complete copy of your records or permanently remove your data.
              </p>
            </div>

            <div className="divide-y divide-outline-variant border-t border-outline-variant">
              {/* Export JSON Backup */}
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-body text-label-lg text-on-surface">
                    Export full backup (JSON)
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Downloads your profile, preferences, budgets, recurring bills, and all transactions.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={exporting || deleting}
                  onClick={() => {
                    void handleExportBackup();
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface hover:border-primary/40 hover:text-primary font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{exporting ? 'Exporting…' : 'Export backup'}</span>
                </button>
              </div>

              {/* Delete All Data */}
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-body text-label-lg text-on-surface">
                    Delete all my data
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Removes all transactions, budget categories, and recurring bills. Keeps your account open.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={exporting || deleting}
                  onClick={() => setConfirmMode('data')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-gutter-md py-2 rounded border border-error/40 bg-surface-container-lowest text-error hover:bg-error-container/50 font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete data</span>
                </button>
              </div>

              {/* Delete Account */}
              <div className="pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-body text-label-lg text-error">
                    Delete my account
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Permanently deletes all your records, profile details, and sign-in account. This cannot be undone.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={exporting || deleting}
                  onClick={() => setConfirmMode('account')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded bg-error text-on-error hover:opacity-90 font-body text-label-sm transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete account</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      <ConfirmActionModal
        open={confirmMode === 'data'}
        title="Delete all your data?"
        description="This will permanently delete all of your transactions, budget categories, recurring bills, and saved AI chat history. Your sign-in account and profile preferences will stay intact. Consider exporting a JSON backup first."
        confirmLabel="Delete all data"
        busyLabel="Deleting…"
        confirmKeyword="DELETE"
        busy={deleting}
        onClose={() => {
          if (!deleting) setConfirmMode(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmActionModal
        open={confirmMode === 'account'}
        title="Delete your account?"
        description="You will be asked to confirm with Google, and then your account, profile, transactions, budgets, recurring bills, and saved chat history will be permanently deleted. This cannot be undone."
        confirmLabel="Delete account"
        busyLabel="Deleting…"
        confirmKeyword="DELETE"
        busy={deleting}
        onClose={() => {
          if (!deleting) setConfirmMode(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
