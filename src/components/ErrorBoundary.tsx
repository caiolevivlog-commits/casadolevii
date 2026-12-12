import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let friendly = 'Ocorreu um erro inesperado ao carregar a página.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        friendly = parsed.error.includes('permission')
          ? 'Acesso não autorizado para esta operação no banco de dados.'
          : parsed.error;
      }
    } catch {
      if (error.message) friendly = error.message;
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error) {
    console.error('Casa do Levi ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-levi-vintage flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFDF8] border border-[#171923]/15 rounded-2xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-[#F46B35]/15 text-[#F46B35] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#171923] mb-2">
              Opa! Uma ferramenta escapou da mão
            </h1>
            <p className="text-sm text-[#171923]/75 mb-6 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#171923] text-[#FFFDF8] text-sm font-semibold hover:bg-[#276C79] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Recarregar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
