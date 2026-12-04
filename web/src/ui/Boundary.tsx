import { Component, type ErrorInfo, type ReactNode } from 'react';
import { t } from '../i18n';

// Gate 3, B3.2: a crash while drawing one page (for example a reply missing a field) shows one plain line
// with "Reload" in place of that page; the shell and the other pages keep working. `whole` wraps the app.
export class Boundary extends Component<{ children: ReactNode; whole?: boolean }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page could not be drawn', error, info.componentStack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={`panel state error${this.props.whole ? ' boundary-whole' : ''}`} role="alert">
        <h2>{t('boundary.title')}</h2>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => window.location.reload()}>
            {t('boundary.reload')}
          </button>
          <a className="btn ghost" href="/">
            {t('state.home')}
          </a>
        </div>
      </div>
    );
  }
}
