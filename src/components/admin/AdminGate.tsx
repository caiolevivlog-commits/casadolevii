import React, { useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  ExternalLink,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../../lib/firebase';
import { checkIsAdminInFirestore } from '../../lib/firestoreService';
import { LeviLogo } from '../LeviLogo';
import { AdminDashboard } from './AdminDashboard';

interface AdminGateProps {
  onBackToSite: () => void;
}

function detectInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Instagram|FBAN|FBAV|WhatsApp|TikTok|BytedanceWebview|Line\/|MicroMessenger|; wv\)/i.test(
    ua
  );
}

function detectMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
}

function isRunningInsideIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function formatAuthErrorPtBr(err: unknown): { message: string; suggestRedirect: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/popup-blocked') {
    return {
      message:
        'O navegador do celular bloqueou a janela pop-up do Google. Permita pop-ups para este site ou use o botão "Entrar sem pop-up" abaixo.',
      suggestRedirect: true,
    };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      message:
        'A janela de login do Google foi fechada antes de concluir. No celular, se o navegador fechar o pop-up ao trocar de aba, tente novamente ou use "Entrar sem pop-up".',
      suggestRedirect: true,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      message: `Este domínio (${window.location.hostname}) não está autorizado no Firebase Authentication. Acesse pelo link oficial do app ou adicione o domínio em Authentication → Settings → Authorized domains no Console do Firebase.`,
      suggestRedirect: false,
    };
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return {
      message:
        'Este navegador bloqueou cookies/armazenamento de login. Abra o link diretamente no Chrome ou Safari (fora do navegador interno de apps ou aba anônima).',
      suggestRedirect: true,
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      message: 'Sem conexão com o servidor de autenticação do Google. Verifique sua internet e tente novamente.',
      suggestRedirect: false,
    };
  }

  return {
    message: rawMessage || 'Falha na autenticação com Google. Tente novamente.',
    suggestRedirect: detectMobileDevice(),
  };
}

export const AdminGate: React.FC<AdminGateProps> = ({ onBackToSite }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showRedirectOption, setShowRedirectOption] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const isInAppBrowser = detectInAppBrowser();
  const isMobile = detectMobileDevice();
  const inIframe = isRunningInsideIframe();

  useEffect(() => {
    let active = true;

    // Complete any pending mobile redirect login seamlessly
    void getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const formatted = formatAuthErrorPtBr(err);
      setAuthError(formatted.message);
      setShowRedirectOption(formatted.suggestRedirect);
    });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setIsAuthorized(false);
        setAuthReady(true);
        return;
      }

      setCheckingRole(true);
      try {
        const verified = Boolean(nextUser.emailVerified);
        const isBootstrapped =
          verified &&
          nextUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
        if (isBootstrapped) {
          setIsAuthorized(true);
        } else if (verified) {
          const existsInAdmins = await checkIsAdminInFirestore(nextUser.uid);
          setIsAuthorized(existsInAdmins);
        } else {
          setIsAuthorized(false);
        }
      } catch {
        setIsAuthorized(false);
      } finally {
        if (active) {
          setCheckingRole(false);
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';

      // On standalone mobile browsers (not inside an iframe), automatically fall back to redirect
      // if the mobile browser blocked the Google popup.
      if (
        !inIframe &&
        !isInAppBrowser &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const formatted = formatAuthErrorPtBr(redirectErr);
          setAuthError(formatted.message);
          setShowRedirectOption(false);
          return;
        }
      }

      const formatted = formatAuthErrorPtBr(err);
      setAuthError(formatted.message);
      setShowRedirectOption(formatted.suggestRedirect && !inIframe);
    } finally {
      setSigningIn(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const formatted = formatAuthErrorPtBr(err);
      setAuthError(formatted.message);
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAuthorized(false);
  };

  if (!authReady || checkingRole) {
    return (
      <div className="min-h-screen bg-levi-vintage flex items-center justify-center p-6">
        <div className="bg-[#FFFDF8] border border-[#171923]/12 rounded-2xl p-8 text-center space-y-3 max-w-sm w-full">
          <div className="flex justify-center">
            <LeviLogo size="sm" />
          </div>
          <p className="text-sm font-semibold text-[#171923]/75">
            Verificando credenciais administrativas...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-levi-vintage flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-[#FFFDF8] border border-[#171923]/15 rounded-2xl overflow-hidden shadow-sm">
          <div className="h-2 w-full levi-caution-strip" aria-hidden="true" />
          <div className="p-6 sm:p-8 space-y-5 text-center">
            <div className="flex justify-center">
              <LeviLogo size="md" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#276C79]">
                <ShieldCheck className="w-4 h-4" />
                Área restrita · /admin
              </div>
              <h1 className="font-display text-2xl font-extrabold text-[#171923]">
                Painel Administrativo
              </h1>
              <p className="text-sm text-[#171923]/75 leading-relaxed">
                Faça login com a conta Google autorizada do Caio Levi para gerenciar presentes,
                reservas, recebimentos e configurações do site.
              </p>
            </div>

            {isInAppBrowser && (
              <div
                role="alert"
                className="rounded-xl bg-[#FFBF27]/20 border border-[#171923]/15 px-4 py-3 text-xs text-[#171923] text-left flex items-start gap-2.5"
              >
                <Smartphone className="w-4 h-4 text-[#F46B35] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Navegador interno detectado:</strong> o Google bloqueia login dentro do
                  Instagram/WhatsApp. Toque no menu do app (⋯) e selecione{' '}
                  <strong>Abrir no Chrome</strong> ou <strong>Abrir no Safari</strong>.
                </p>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="rounded-xl bg-[#F46B35]/12 border border-[#F46B35]/35 px-4 py-3 text-xs text-[#9c2f06] text-left leading-relaxed"
              >
                {authError}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-sm font-bold hover:bg-[#276C79] transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                {signingIn ? 'Conectando...' : 'Entrar com Google'}
              </button>

              {(showRedirectOption || (isMobile && !inIframe)) && !isInAppBrowser && (
                <button
                  type="button"
                  onClick={handleRedirectSignIn}
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF3E6] border border-[#171923]/15 text-[#171923] text-xs font-bold hover:border-[#276C79] hover:text-[#276C79] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Entrar sem pop-up (modo alternativo para celular)
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171923]/70 hover:text-[#171923] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para a lista pública
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-levi-vintage flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFDF8] border border-[#171923]/15 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#F46B35]/15 text-[#F46B35] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-extrabold text-[#171923]">
              Acesso não autorizado
            </h1>
            <p className="text-sm text-[#171923]/75 leading-relaxed">
              A conta <strong>{user.email}</strong> não possui permissão de administrador na Casa do
              Levi. As regras de segurança do Firestore bloqueiam qualquer alteração por contas não
              autorizadas.
            </p>
            <p className="text-xs font-mono text-[#171923]/55 break-all bg-[#FAF3E6] p-2.5 rounded-lg">
              UID: {user.uid}
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#171923] text-[#FFFDF8] text-sm font-bold hover:bg-[#F46B35] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sair e trocar de conta
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#171923]/15 text-sm font-semibold text-[#171923] hover:bg-[#FAF3E6] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para o site público
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboard user={user} onSignOut={handleSignOut} onBackToSite={onBackToSite} />;
};
