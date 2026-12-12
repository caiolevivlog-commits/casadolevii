import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ArrowLeft, LogIn, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../../lib/firebase';
import { checkIsAdminInFirestore } from '../../lib/firestoreService';
import { LeviLogo } from '../LeviLogo';
import { AdminDashboard } from './AdminDashboard';

interface AdminGateProps {
  onBackToSite: () => void;
}

export const AdminGate: React.FC<AdminGateProps> = ({ onBackToSite }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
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
        setCheckingRole(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha na autenticação com Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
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
      <div className="min-h-screen bg-levi-vintage flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFDF8] border border-[#171923]/15 rounded-2xl overflow-hidden shadow-sm">
          <div className="h-2 w-full levi-caution-strip" aria-hidden="true" />
          <div className="p-8 space-y-6 text-center">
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

            {authError && (
              <div
                role="alert"
                className="rounded-xl bg-[#F46B35]/12 border border-[#F46B35]/35 px-4 py-3 text-xs text-[#9c2f06] text-left"
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-sm font-bold hover:bg-[#276C79] transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'Conectando...' : 'Entrar com Google'}
            </button>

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
