import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';
import { loadLanguage } from '../../store/storage';
import { translate } from '../../i18n/translations';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Tournament Organizer uncaught render error:', error, info);
  }

  handleDownloadRescue = () => {
    try {
      const dump: Record<string, unknown> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('to_v1_')) continue;
        const val = localStorage.getItem(key);
        try {
          dump[key] = val ? JSON.parse(val) : val;
        } catch {
          dump[key] = val;
        }
      }
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tournament-organizer-rescue-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = loadLanguage();
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg p-6 text-fg">
        <div className="max-w-md w-full rounded-2xl border border-danger/40 bg-surface p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3 text-danger">
            <AlertTriangle className="h-7 w-7 shrink-0" />
            <h1 className="text-xl font-extrabold">{translate(lang, 'crashTitle')}</h1>
          </div>
          <p className="text-sm text-fg-muted">{translate(lang, 'crashBody')}</p>
          {this.state.errorMessage && (
            <pre className="overflow-x-auto rounded-xl border border-border bg-surface-elevated p-3 text-xs text-danger">
              {this.state.errorMessage}
            </pre>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleDownloadRescue}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-fg hover:border-accent"
            >
              <Download className="h-4 w-4 text-accent" />
              {translate(lang, 'downloadRescueBackup')}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-accent-fg"
            >
              <RotateCcw className="h-4 w-4" />
              {translate(lang, 'reloadApp')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
