import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Terjadi kesalahan tidak terduga.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed.operationType) {
          friendly = `Operasi database (${parsed.operationType} pada ${parsed.path}) tidak dapat diproses: ${parsed.error}`;
        }
      } catch {
        // Keep original message
      }
      return (
        <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <h1 className="text-lg font-bold text-[#0F2140]">Terjadi Kendala Sistem</h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{friendly}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2 text-sm font-medium bg-[#0F2140] text-white rounded-lg hover:bg-[#17305C] transition-colors"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
