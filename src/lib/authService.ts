
import { requireSupabase, setAuthRememberPreference } from './supabase'
import type { CustomerProfile } from './profileStore'

export class AuthMessage extends Error {
  field?: 'email' | 'password'
  silent: boolean

  constructor(
    message: string,
    opts: { field?: 'email' | 'password'; silent?: boolean } = {},
  ) {
    super(message)
    this.name = 'AuthMessage'
    this.field = opts.field
    this.silent = opts.silent ?? false
  }
}

const NOT_CONFIGURED =
  'Sign-in is not set up yet. Check your Supabase environment settings and restart the site.'

export function toAuthMessage(err: unknown): AuthMessage {
  if (err instanceof AuthMessage) return err

  const code =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code: unknown }).code)
      : ''

  const message =
    typeof err === 'object' && err && 'message' in err
      ? String((err as { message: unknown }).message).toLowerCase()
      : ''

  switch (code) {
    case 'invalid_credentials':
      return new AuthMessage('Incorrect email or password. Please try again.')

    case 'email_address_invalid':
      return new AuthMessage('Enter a valid email address.', { field: 'email' })

    case 'email_exists':
    case 'user_already_exists':
      return new AuthMessage(
        'An account with this email already exists. Try logging in instead.',
        { field: 'email' },
      )

    case 'weak_password':
    case 'weak_password_error':
      return new AuthMessage('Choose a stronger password.', { field: 'password' })

    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return new AuthMessage('Too many attempts. Please wait a few minutes and try again.')

    case 'user_banned':
      return new AuthMessage('This account has been disabled. Please contact us for help.')

    case 'provider_disabled':
      return new AuthMessage('This sign-in method is not enabled yet.')

    case 'validation_failed':
      return new AuthMessage('Some information is invalid. Please check your details.')

    default:
      if (message.includes('network') || message.includes('fetch')) {
        return new AuthMessage('Network problem. Check your connection and try again.')
      }

      if (message.includes('popup') && message.includes('closed')) {
        return new AuthMessage('', { silent: true })
      }

      if (message.includes('email not confirmed')) {
        return new AuthMessage('Please verify your email address before logging in.')
      }

      if (message.includes('already registered')) {
        return new AuthMessage(
          'An account with this email already exists. Try logging in instead.',
          { field: 'email' },
        )
      }

      if (message.includes('password')) {
        return new AuthMessage('Choose a stronger password.', { field: 'password' })
      }

      return new AuthMessage(
        message ? 'Something went wrong. Please try again.' : NOT_CONFIGURED,
      )
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
  remember: boolean,
): Promise<void> {
  try {
    setAuthRememberPreference(remember)

    const { error } = await requireSupabase().auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) throw error
  } catch (err) {
    throw toAuthMessage(err)
  }
}

export interface SignUpInput extends CustomerProfile {
  email: string
  password: string
}

export async function signUpWithEmail(input: SignUpInput): Promise<void> {
  try {
    setAuthRememberPreference(true)

    const firstName = input.firstName.trim()
    const lastName = input.lastName.trim()
    const fullName = `${firstName} ${lastName}`.trim()

    const { error } = await requireSupabase().auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          firstName,
          lastName,
          full_name: fullName,
          phone: input.phone,
        },
      },
    })

    if (error) throw error
  } catch (err) {
    throw toAuthMessage(err)
  }
}

export type SocialProvider = 'google'

export async function signInWithProvider(
  provider: SocialProvider,
  remember = true,
): Promise<void> {
  try {
    setAuthRememberPreference(remember)

    const { error } = await requireSupabase().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin,
      },
    })

    if (error) throw error
  } catch (err) {
    throw toAuthMessage(err)
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  try {
    const { error } = await requireSupabase().auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      },
    )

    if (error) throw error
  } catch (err) {
    throw toAuthMessage(err)
  }
}
