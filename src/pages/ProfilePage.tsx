import { FormEvent, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Calendar,
  Download,
  Globe,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Phone,
  PiggyBank,
  ShieldCheck,
  Sun,
  Trash2,
  User,
  Briefcase,
  Target,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { ThemeMode, useTheme } from '../context/ThemeContext';
import {
  ALLOWED_CURRENCIES,
  assertValidAmount,
  CURRENCY_META,
  sanitizeSafeText,
  validatePhone,
  VALIDATION_LIMITS,
} from '../domain/validation';
import { CurrencyCode, DateFormatOption, RoutePath, TransactionType } from '../types/finance';
import { DATE_FORMAT_OPTIONS, getCurrencySymbol } from '../utils/format';

interface ProfilePageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

type ProfileFieldErrors = Partial<
  Record<
    | 'displayName'
    | 'phone'
    | 'country'
    | 'occupation'
    | 'bio'
    | 'monthlyIncomeGoal'
    | 'monthlyInitialSaving',
    string
  >
>;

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
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(currency);
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [occupation, setOccupation] = useState('');
  const [bio, setBio] = useState('');
  const [monthlyIncomeGoal, setMonthlyIncomeGoal] = useState('');
  const [monthlyInitialSaving, setMonthlyInitialSaving] = useState('');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'data' | 'account' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || user?.displayName || '');
      setSelectedCurrency(profile.currency || 'INR');
      setPhone(profile.phone ?? '');
      setCountry(profile.country ?? '');
      setOccupation(profile.occupation ?? '');
      setBio(profile.bio ?? '');
      setMonthlyIncomeGoal(
        profile.monthlyIncomeGoal !== undefined && profile.monthlyIncomeGoal > 0
          ? String(profile.monthlyIncomeGoal)
          : ''
      );
      setMonthlyInitialSaving(
        profile.monthlyInitialSaving !== undefined && profile.monthlyInitialSaving > 0
          ? String(profile.monthlyInitialSaving)
          : ''
      );
      setFieldErrors({});
    } else if (user) {
      setDisplayName(user.displayName || '');
    }
  }, [profile, user]);

  const validateFields = (): {
    valid: boolean;
    errors: ProfileFieldErrors;
    parsed?: {
      displayName: string;
      currency: CurrencyCode;
      phone: string;
      country: string;
      occupation: string;
      bio: string;
      monthlyIncomeGoal: number | null;
      monthlyInitialSaving: number | null;
    };
  } => {
    const errors: ProfileFieldErrors = {};
    let cleanName = '';
    let cleanPhone = '';
    let cleanCountry = '';
    let cleanOccupation = '';
    let cleanBio = '';
    let parsedGoal: number | null = null;
    let parsedInitialSaving: number | null = null;

    try {
      cleanName = sanitizeSafeText(displayName, 'Full name', {
        required: true,
        minLen: VALIDATION_LIMITS.DISPLAY_NAME_MIN,
        maxLen: VALIDATION_LIMITS.DISPLAY_NAME_MAX,
      });
    } catch (err) {
      errors.displayName = err instanceof Error ? err.message : 'Enter a valid full name.';
    }

    try {
      cleanPhone = validatePhone(phone);
    } catch (err) {
      errors.phone = err instanceof Error ? err.message : 'Enter a valid phone number.';
    }

    try {
      cleanCountry = sanitizeSafeText(country, 'Country', {
        maxLen: VALIDATION_LIMITS.COUNTRY_MAX,
      });
    } catch (err) {
      errors.country = err instanceof Error ? err.message : 'Enter a valid country.';
    }

    try {
      cleanOccupation = sanitizeSafeText(occupation, 'Occupation', {
        maxLen: VALIDATION_LIMITS.OCCUPATION_MAX,
      });
    } catch (err) {
      errors.occupation = err instanceof Error ? err.message : 'Enter a valid occupation.';
    }

    try {
      cleanBio = sanitizeSafeText(bio, 'Bio', {
        maxLen: VALIDATION_LIMITS.BIO_MAX,
      });
    } catch (err) {
      errors.bio = err instanceof Error ? err.message : 'Enter a valid bio.';
    }

    const trimmedGoal = monthlyIncomeGoal.trim();
    if (trimmedGoal) {
      const numeric = Number(trimmedGoal);
      try {
        parsedGoal = assertValidAmount(numeric, true, 'Monthly income goal');
      } catch (err) {
        errors.monthlyIncomeGoal =
          err instanceof Error ? err.message : 'Enter a valid income target.';
      }
    }

    const trimmedInitialSaving = monthlyInitialSaving.trim();
    if (trimmedInitialSaving) {
      const numeric = Number(trimmedInitialSaving);
      try {
        parsedInitialSaving = assertValidAmount(numeric, true, 'Initial monthly saving');
        if (parsedInitialSaving === 0) parsedInitialSaving = null;
      } catch (err) {
        errors.monthlyInitialSaving =
          err instanceof Error ? err.message : 'Enter a valid initial saving amount.';
      }
    }

    const valid = Object.keys(errors).length === 0;
    return {
      valid,
      errors,
      parsed: valid
        ? {
            displayName: cleanName,
            currency: selectedCurrency,
            phone: cleanPhone,
            country: cleanCountry,
            occupation: cleanOccupation,
            bio: cleanBio,
            monthlyIncomeGoal: parsedGoal,
            monthlyInitialSaving: parsedInitialSaving,
          }
        : undefined,
    };
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateFields();
    setFieldErrors(check.errors);
    if (!check.valid || !check.parsed) {
      showAlert({
        tone: 'error',
        title: 'Check profile fields',
        description: Object.values(check.errors)[0] ?? 'Please fix the highlighted fields.',
      });
      return;
    }

    setSaving(true);
    try {
      await updateProfile(check.parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save profile.';
      showAlert({
        tone: 'error',
        title: 'Could not save profile',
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
      const raw = err instanceof Error ? err.message : 'Operation failed.';
      const msg = raw.includes('popup-closed-by-user')
        ? 'Verification was cancelled. No data was deleted.'
        : raw;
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
  const baselineCurrency: CurrencyCode = profile?.currency || 'INR';
  const baselinePhone = profile?.phone ?? '';
  const baselineCountry = profile?.country ?? '';
  const baselineOccupation = profile?.occupation ?? '';
  const baselineBio = profile?.bio ?? '';
  const baselineGoal =
    profile?.monthlyIncomeGoal !== undefined && profile.monthlyIncomeGoal > 0
      ? String(profile.monthlyIncomeGoal)
      : '';
  const baselineInitialSaving =
    profile?.monthlyInitialSaving !== undefined && profile.monthlyInitialSaving > 0
      ? String(profile.monthlyInitialSaving)
      : '';

  const isDirty =
    displayName !== baselineName ||
    selectedCurrency !== baselineCurrency ||
    phone !== baselinePhone ||
    country !== baselineCountry ||
    occupation !== baselineOccupation ||
    bio !== baselineBio ||
    monthlyIncomeGoal !== baselineGoal ||
    monthlyInitialSaving !== baselineInitialSaving;

  const handleReset = () => {
    setDisplayName(baselineName);
    setSelectedCurrency(baselineCurrency);
    setPhone(baselinePhone);
    setCountry(baselineCountry);
    setOccupation(baselineOccupation);
    setBio(baselineBio);
    setMonthlyIncomeGoal(baselineGoal);
    setMonthlyInitialSaving(baselineInitialSaving);
    setFieldErrors({});
  };

  const memberSince = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Recently joined';

  const symbol = getCurrencySymbol(selectedCurrency);

  return (
    <AppShell activeRoute="profile" onNavigate={onNavigate}>
      {/* Desktop Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-headline text-headline-lg text-on-surface">Profile & account</h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Update your name, currency, and date format.
          </p>
        </div>
      </header>

      {/* Mobile Heading */}
      <div className="lg:hidden flex items-center justify-between gap-2">
        <h1 className="font-headline text-headline-lg text-on-surface">Profile</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Account Identity Summary Card */}
        <section
          aria-label="Account summary"
          className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-center gap-gutter-md">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName || user.displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-outline-variant shrink-0"
              />
            ) : (
              <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary-95 text-primary shrink-0">
                <User className="w-7 h-7" aria-hidden="true" />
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
                  <span>Verified account</span>
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-outline-variant pt-gutter-md flex flex-col gap-3">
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
              <span>Your data stays private to your account</span>
            </div>
          </div>

          <div className="border-t border-outline-variant pt-gutter-md">
            <button
              type="button"
              disabled={signingOut}
              onClick={() => {
                void handleSignOut();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded bg-error-container/60 text-on-error-container font-body text-label-lg hover:bg-error-container transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing out…' : 'Sign out of Clearflow'}</span>
            </button>
          </div>
        </section>

        {/* Editable Basic Details Form */}
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
          className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg"
        >
          {/* Preferences Section */}
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-lg text-on-surface">Preferences</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Display settings used across your dashboard, budgets, and statements.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {/* Currency Preference */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Default currency
                </span>
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
                  disabled={saving}
                  className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none disabled:opacity-60"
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
                  Date format (saves immediately)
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
                  className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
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
                  Appearance (saves immediately)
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
                        className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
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
          </div>

          <div className="border-t border-outline-variant pt-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-lg text-on-surface">Personal details</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Optional details to personalize your profile and monthly targets.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {/* Display Name */}
              <label className="flex flex-col gap-gutter-xs sm:col-span-2">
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
                <span>Monthly income goal ({selectedCurrency})</span>
              </span>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-on-surface-variant font-body text-body-md pointer-events-none">
                  {symbol}
                </span>
                <input
                  type="number"
                  step="100"
                  min="0"
                  max={VALIDATION_LIMITS.MAX_INCOME_GOAL}
                  value={monthlyIncomeGoal}
                  onChange={(e) => {
                    setMonthlyIncomeGoal(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, monthlyIncomeGoal: undefined }));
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

            {/* Initial Monthly Saving */}
            <label className="flex flex-col gap-gutter-xs sm:col-span-2">
              <span className="font-body text-label-sm text-on-surface-variant inline-flex items-center gap-1">
                <PiggyBank className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Initial monthly saving ({selectedCurrency})</span>
              </span>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-on-surface-variant font-body text-body-md pointer-events-none">
                  {symbol}
                </span>
                <input
                  type="number"
                  step="100"
                  min="0"
                  max={VALIDATION_LIMITS.MAX_INCOME_GOAL}
                  value={monthlyInitialSaving}
                  onChange={(e) => {
                    setMonthlyInitialSaving(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, monthlyInitialSaving: undefined }));
                  }}
                  placeholder="Amount kept aside first before spending"
                  disabled={saving}
                  aria-invalid={Boolean(fieldErrors.monthlyInitialSaving)}
                  className={`w-full pl-8 pr-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface tabular-nums placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                    fieldErrors.monthlyInitialSaving
                      ? 'border-error focus:border-error focus:ring-error-container'
                      : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                  }`}
                />
              </div>
              {fieldErrors.monthlyInitialSaving ? (
                <span role="alert" className="font-body text-label-sm text-error">
                  {fieldErrors.monthlyInitialSaving}
                </span>
              ) : (
                <span className="font-body text-[12px] text-on-surface-variant">
                  Kept aside before spending; any leftover from your remaining income adds to total monthly savings.
                </span>
              )}
            </label>

            {/* Phone */}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm text-on-surface-variant inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Phone number</span>
              </span>
              <input
                type="tel"
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="+91 98765 43210"
                disabled={saving}
                aria-invalid={Boolean(fieldErrors.phone)}
                className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                  fieldErrors.phone
                    ? 'border-error focus:border-error focus:ring-error-container'
                    : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                }`}
              />
              {fieldErrors.phone && (
                <span role="alert" className="font-body text-label-sm text-error">
                  {fieldErrors.phone}
                </span>
              )}
            </label>

            {/* Country */}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm text-on-surface-variant inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Country / region</span>
              </span>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.COUNTRY_MAX}
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, country: undefined }));
                }}
                placeholder="India"
                disabled={saving}
                aria-invalid={Boolean(fieldErrors.country)}
                className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                  fieldErrors.country
                    ? 'border-error focus:border-error focus:ring-error-container'
                    : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                }`}
              />
              {fieldErrors.country && (
                <span role="alert" className="font-body text-label-sm text-error">
                  {fieldErrors.country}
                </span>
              )}
            </label>

            {/* Occupation */}
            <label className="flex flex-col gap-gutter-xs sm:col-span-2">
              <span className="font-body text-label-sm text-on-surface-variant inline-flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Occupation / role</span>
              </span>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.OCCUPATION_MAX}
                value={occupation}
                onChange={(e) => {
                  setOccupation(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, occupation: undefined }));
                }}
                placeholder="e.g. Software Engineer, Designer, Student"
                disabled={saving}
                aria-invalid={Boolean(fieldErrors.occupation)}
                className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                  fieldErrors.occupation
                    ? 'border-error focus:border-error focus:ring-error-container'
                    : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                }`}
              />
              {fieldErrors.occupation && (
                <span role="alert" className="font-body text-label-sm text-error">
                  {fieldErrors.occupation}
                </span>
              )}
            </label>

            {/* Personal Goal / Bio */}
            <label className="flex flex-col gap-gutter-xs sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-label-sm text-on-surface-variant">
                  Short note or savings goal
                </span>
                <span className="font-body text-label-sm text-outline tabular-nums">
                  {bio.length}/{VALIDATION_LIMITS.BIO_MAX}
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={VALIDATION_LIMITS.BIO_MAX}
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, bio: undefined }));
                }}
                placeholder="Saving for an emergency fund or upcoming trip…"
                disabled={saving}
                aria-invalid={Boolean(fieldErrors.bio)}
                className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 resize-none ${
                  fieldErrors.bio
                    ? 'border-error focus:border-error focus:ring-error-container'
                    : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                }`}
              />
              {fieldErrors.bio && (
                <span role="alert" className="font-body text-label-sm text-error">
                  {fieldErrors.bio}
                </span>
              )}
            </label>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            <p
              className={`font-body text-body-sm ${
                isDirty ? 'text-warning font-medium' : 'text-on-surface-variant'
              }`}
            >
              {isDirty
                ? 'You have unsaved changes.'
                : 'Your email address cannot be changed here.'}
            </p>
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              {isDirty && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleReset}
                  className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-md py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-body text-label-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  Discard
                </button>
              )}
              <button
                type="submit"
                disabled={saving || !isDirty}
                className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-lg py-2.5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </div>
        </form>

        {/* Data & Privacy Controls */}
        <section
          aria-label="Data and privacy"
          className="lg:col-start-5 lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-title-lg text-on-surface">Data & privacy</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Export a complete copy of your records or permanently remove your data.
            </p>
          </div>

          <div className="divide-y divide-outline-variant border-t border-outline-variant">
            {/* Export JSON Backup */}
            <div className="py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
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
            <div className="py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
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
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded border border-error/40 bg-surface-container-lowest text-error hover:bg-error-container/50 font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Delete data</span>
              </button>
            </div>

            {/* Delete Account */}
            <div className="pt-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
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
