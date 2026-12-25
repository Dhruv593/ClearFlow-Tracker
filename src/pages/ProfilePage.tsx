import { FormEvent, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Calendar,
  Globe,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  User,
  Briefcase,
  Target,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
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
  Record<'displayName' | 'phone' | 'country' | 'occupation' | 'bio' | 'monthlyIncomeGoal', string>
>;

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, profile, currency, dateFormat, setDateFormat, updateProfile, signOut } =
    useFinance();
  const { showAlert } = useNotchAlert();

  const [displayName, setDisplayName] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(currency);
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [occupation, setOccupation] = useState('');
  const [bio, setBio] = useState('');
  const [monthlyIncomeGoal, setMonthlyIncomeGoal] = useState('');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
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
    };
  } => {
    const errors: ProfileFieldErrors = {};
    let cleanName = '';
    let cleanPhone = '';
    let cleanCountry = '';
    let cleanOccupation = '';
    let cleanBio = '';
    let parsedGoal: number | null = null;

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
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-title-lg text-on-surface">Basic details</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Used across your dashboard, budgets, and statements.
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
                className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
              >
                {DATE_FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} ({opt.example})
                  </option>
                ))}
              </select>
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

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            <p className="font-body text-body-sm text-on-surface-variant">
              Your email address cannot be changed here.
            </p>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-lg py-2.5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
