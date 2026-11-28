
import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Loader2, Mail, User } from 'lucide-react'
import AuthShell from '../../components/auth/AuthShell'
import { AuthField, PasswordField } from '../../components/auth/AuthField'
import PhoneField from '../../components/auth/PhoneField'
import SocialButtons from '../../components/auth/SocialButtons'
import { useAuthFlow } from './useAuthFlow'
import {
  signInWithProvider,
  signUpWithEmail,
  toAuthMessage,
  type SocialProvider,
} from '../../lib/authService'
import {
  DEFAULT_COUNTRY_ISO,
  findCountry,
  toInternationalPhone,
  validateEmail,
  validateName,
  validateNewPassword,
  validatePhone,
} from '../../lib/authValidation'

type Field =
  | 'firstName'
  | 'lastName'
  | 'phone'
  | 'email'
  | 'password'
  | 'confirm'

type Errors = Partial<Record<Field, string>>

const ORDER: Field[] = [
  'firstName',
  'lastName',
  'phone',
  'email',
  'password',
  'confirm',
]

export default function SignupPage() {
  const { begin, fail, succeed, welcome } = useAuthFlow()

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [countryIso, setCountryIso] = useState(DEFAULT_COUNTRY_ISO)
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [busy, setBusy] = useState(false)
  const [social, setSocial] = useState<SocialProvider | null>(null)

  const inFlight = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)

  const country = findCountry(countryIso)

  const set = (field: Field, message: string) => {
    setErrors((current) => ({
      ...current,
      [field]: message,
    }))
  }

  const clear = (field: Field) => {
    setErrors((current) =>
      current[field]
        ? { ...current, [field]: '' }
        : current,
    )
  }

  function clearMessages() {
    setFormError('')
    setSuccessMessage('')
  }

  function validateAll(): Errors {
    return {
      firstName: validateName(firstName, 'first name'),
      lastName: validateName(lastName, 'last name'),
      phone: validatePhone(phone, country),
      email: validateEmail(email),
      password: validateNewPassword(password),
      confirm: !confirm
        ? 'Confirm your password.'
        : confirm !== password
          ? 'Passwords do not match.'
          : '',
    }
  }

  function focusField(field: Field) {
    const element = formRef.current?.querySelector<HTMLElement>(
      `[data-field="${field}"] input, [data-field="${field}"] select`,
    )

    element?.focus()
  }

  async function run(
    action: () => Promise<void>,
    options?: { showConfirmation?: boolean },
  ) {
    if (inFlight.current) return

    inFlight.current = true
    clearMessages()
    begin()

    try {
      await action()

      if (options?.showConfirmation) {
        setSuccessMessage(
          'Your account has been created! Please check your email and click the verification link to activate your account. You can log in after verifying your email.',
        )
      } else {
        succeed()
      }
    } catch (err) {
      fail()

      const message = toAuthMessage(err)

      if (!message.silent) {
        if (message.field) {
          set(message.field, message.message)
        } else {
          setFormError(message.message)
        }
      }
    } finally {
      inFlight.current = false
      setBusy(false)
      setSocial(null)
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (inFlight.current) return

    const nextErrors = validateAll()

    setErrors(nextErrors)

    const firstInvalidField = ORDER.find(
      (field) => nextErrors[field],
    )

    if (firstInvalidField) {
      focusField(firstInvalidField)
      return
    }

    setBusy(true)

    void run(
      () =>
        signUpWithEmail({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: toInternationalPhone(phone, country),
          email: email.trim(),
          password,
        }),
      { showConfirmation: true },
    )
  }

  function onProvider(provider: SocialProvider) {
    if (inFlight.current) return

    setSocial(provider)

    void run(() => signInWithProvider(provider))
  }

  const working = busy || social !== null

  return (
    <AuthShell
      titleLead="Create Your"
      titleAccent="Account"
      subtitle="Join AFA iPhone Store and get access to exclusive offers, new arrivals and more."
      size="wide"
      backTo="/login"
      backLabel="Back to Login"
    >
      <form
        ref={formRef}
        className="afa-form"
        onSubmit={onSubmit}
        noValidate
        aria-busy={working || undefined}
      >
        <div className="afa-grid-2">
          <div data-field="firstName">
            <AuthField
              label="First name"
              icon={User}
              autoComplete="given-name"
              value={firstName}
              onChange={(value) => {
                setFirstName(value)
                clear('firstName')
                clearMessages()
              }}
              onBlur={() =>
                firstName &&
                set(
                  'firstName',
                  validateName(firstName, 'first name'),
                )
              }
              error={errors.firstName}
            />
          </div>

          <div data-field="lastName">
            <AuthField
              label="Last name"
              icon={User}
              autoComplete="family-name"
              value={lastName}
              onChange={(value) => {
                setLastName(value)
                clear('lastName')
                clearMessages()
              }}
              onBlur={() =>
                lastName &&
                set(
                  'lastName',
                  validateName(lastName, 'last name'),
                )
              }
              error={errors.lastName}
            />
          </div>
        </div>

        <div data-field="phone">
          <PhoneField
            countryIso={countryIso}
            onCountryChange={(iso) => {
              setCountryIso(iso)
              clear('phone')
              clearMessages()
            }}
            value={phone}
            onChange={(value) => {
              setPhone(value)
              clear('phone')
              clearMessages()
            }}
            onBlur={() =>
              phone && set('phone', validatePhone(phone, country))
            }
            error={errors.phone}
          />
        </div>

        <div data-field="email">
          <AuthField
            label="Email address"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(value) => {
              setEmail(value)
              clear('email')
              clearMessages()
            }}
            onBlur={() =>
              email && set('email', validateEmail(email))
            }
            error={errors.email}
          />
        </div>

        <div data-field="password">
          <PasswordField
            label="Create password"
            autoComplete="new-password"
            value={password}
            onChange={(value) => {
              setPassword(value)
              clear('password')
              clearMessages()

              if (confirm) {
                set(
                  'confirm',
                  value === confirm
                    ? ''
                    : 'Passwords do not match.',
                )
              }
            }}
            error={errors.password}
          />
        </div>

        <div data-field="confirm">
          <PasswordField
            label="Confirm password"
            autoComplete="new-password"
            value={confirm}
            onChange={(value) => {
              setConfirm(value)
              clear('confirm')
              clearMessages()
            }}
            onBlur={() =>
              confirm &&
              set(
                'confirm',
                confirm === password
                  ? ''
                  : 'Passwords do not match.',
              )
            }
            error={errors.confirm}
          />
        </div>

        {formError && (
          <p className="afa-form-error" role="alert">
            {formError}
          </p>
        )}

        {successMessage && (
          <p className="afa-form-success" role="status">
            {successMessage}
          </p>
        )}

        <button
          type="submit"
          className="afa-gold-btn"
          disabled={working}
          aria-busy={busy || undefined}
        >
          {busy ? (
            <>
              <Loader2
                size={18}
                className="afa-spin"
                aria-hidden="true"
              />
              Creating account…
            </>
          ) : (
            <>
              Create Account
              <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>

        <SocialButtons
          onProvider={onProvider}
          disabled={working}
          busy={social}
          showApple={false}
        />

        <p className="afa-switch">
          Already have an account?{' '}
          <Link to="/login">Log In</Link>
        </p>
      </form>

      {welcome}
    </AuthShell>
  )
}
