import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authClient } from '../../lib/auth-client';
import { forgetPreviousIdentity } from '../session/identity';
import { type AuthErrorKey, authErrorKey } from './auth-errors';
import { AuthFormView } from './auth-form-view';
import {
  hasProblem,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  type SignUpProblems,
  signUpProblems,
} from './credentials';
import { authFailureMessage, problemMessage } from './messages';

const NO_PROBLEMS: SignUpProblems = { name: null, email: null, password: null };

/**
 * Creating an account — the first screen of the "under a minute" path (spec §1).
 *
 * Three fields and no confirmation field: there is no email verification in the
 * MVP, so a typed-twice password would be the only thing standing between
 * somebody and their own home. Sign-up signs the person in, and the gate sends
 * them straight to "start a home or join one".
 */
export function SignUpContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problems, setProblems] = useState<SignUpProblems>(NO_PROBLEMS);
  const [failure, setFailure] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = useCallback(async (): Promise<void> => {
    if (submitting) return;
    const found = signUpProblems({ name, email, password });
    setProblems(found);
    setFailure(null);
    if (hasProblem(found)) return;

    setSubmitting(true);
    try {
      const { error } = await authClient.signUp.email({
        name: name.trim(),
        email: normalizeEmail(email),
        password,
      });
      if (error !== null && error !== undefined) {
        setFailure(authErrorKey(error));
        setSubmitting(false);
        return;
      }
      // The sticker that sent them here in the first place survives the arrival
      // (`features/session/identity.ts`).
      forgetPreviousIdentity(queryClient, { keepPendingScan: true });
    } catch (caught) {
      setFailure(authErrorKey(caught));
      setSubmitting(false);
    }
  }, [email, name, password, queryClient, submitting]);

  return (
    <AuthFormView
      title={t('auth.signUpTitle')}
      caption={t('auth.signUpCaption')}
      pose="sitting"
      // The calico here, the tabby on sign-in: two doors, two cats.
      cat="calico"
      sprig="lavender"
      name={{
        label: t('auth.name'),
        value: name,
        onChangeText: setName,
        error: problemMessage(t, problems.name),
        placeholder: t('auth.namePlaceholder'),
      }}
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
        hint: t('auth.passwordHint', { count: MIN_PASSWORD_LENGTH }),
      }}
      submitLabel={t('auth.signUp')}
      onSubmit={() => void submit()}
      submitting={submitting}
      failure={authFailureMessage(t, failure)}
      backLabel={t('common.back')}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
      footerQuestion={t('auth.haveAccount')}
      footerAction={t('auth.signIn')}
      onFooterPress={() => router.replace('/sign-in')}
      testID="screen-sign-up"
    />
  );
}
