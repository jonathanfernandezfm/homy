import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authClient } from '../../lib/auth-client';
import { forgetPreviousIdentity } from '../session/identity';
import { type AuthErrorKey, authErrorKey } from './auth-errors';
import { AuthFormView } from './auth-form-view';
import { hasProblem, normalizeEmail, type SignInProblems, signInProblems } from './credentials';
import { authFailureMessage, problemMessage } from './messages';

const NO_PROBLEMS: SignInProblems = { email: null, password: null };

/**
 * Signing back in.
 *
 * Nothing here navigates on success: the session gate owns where a signed-in
 * person belongs, and it already knows whether they have a household. The
 * button therefore stays in its loading state until the gate replaces this
 * screen, which is also exactly what it should look like.
 */
export function SignInContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problems, setProblems] = useState<SignInProblems>(NO_PROBLEMS);
  const [failure, setFailure] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = useCallback(async (): Promise<void> => {
    if (submitting) return;
    const found = signInProblems({ email, password });
    setProblems(found);
    setFailure(null);
    if (hasProblem(found)) return;

    setSubmitting(true);
    try {
      const { error } = await authClient.signIn.email({
        email: normalizeEmail(email),
        password,
      });
      if (error !== null && error !== undefined) {
        setFailure(authErrorKey(error));
        setSubmitting(false);
        return;
      }
      // The sticker this person scanned a minute ago survives: they are the
      // arrival, not the departure (`features/session/identity.ts`).
      forgetPreviousIdentity(queryClient, { keepPendingScan: true });
    } catch (caught) {
      // A thrown error is a request that never completed — an unreachable host,
      // a dropped connection — rather than an answer the server authored.
      setFailure(authErrorKey(caught));
      setSubmitting(false);
    }
  }, [email, password, queryClient, submitting]);

  return (
    <AuthFormView
      title={t('auth.signInTitle')}
      caption={t('auth.signInCaption')}
      sprig="fern"
      email={{
        label: t('auth.email'),
        value: email,
        onChangeText: setEmail,
        error: problemMessage(t, problems.email),
        placeholder: t('auth.emailPlaceholder'),
      }}
      password={{
        label: t('auth.password'),
        value: password,
        onChangeText: setPassword,
        error: problemMessage(t, problems.password),
      }}
      submitLabel={t('auth.signIn')}
      onSubmit={() => void submit()}
      submitting={submitting}
      failure={authFailureMessage(t, failure)}
      backLabel={t('common.back')}
      // A deep link can land here with nothing behind it, and `back()` on an
      // empty stack is a no-op that looks like a broken button.
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
      footerQuestion={t('auth.noAccount')}
      footerAction={t('auth.signUp')}
      onFooterPress={() => router.replace('/sign-up')}
      testID="screen-sign-in"
    />
  );
}
