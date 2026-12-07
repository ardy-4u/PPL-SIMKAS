export type PortalScope = 'user' | 'pengurus' | 'unknown';

const DEFAULT_ADMIN_PORTAL_PATH = '/panel-pengurus-dt';
export const USER_PORTAL_PATH = '/portal';

function normalizePath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed === '/') return '/';
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

export function getAdminPortalPath(): string {
  const configured = import.meta.env?.VITE_ADMIN_PORTAL_PATH;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    const withSlash = configured.trim().startsWith('/') ? configured.trim() : `/${configured.trim()}`;
    return normalizePath(withSlash);
  }
  return DEFAULT_ADMIN_PORTAL_PATH;
}

export function getActiveRoutePath(): string {
  if (window.location.protocol === 'file:' && window.location.hash.startsWith('#/')) {
    return normalizePath(window.location.hash.slice(1).split('?')[0]);
  }
  return normalizePath(window.location.pathname);
}

export function resolvePortalScope(pathname: string = getActiveRoutePath()): PortalScope {
  const normalized = normalizePath(pathname);
  const adminPath = getAdminPortalPath();

  if (normalized === adminPath) {
    return 'pengurus';
  }

  if (normalized === '/' || normalized === USER_PORTAL_PATH || normalized === '/index.html') {
    return 'user';
  }

  return 'unknown';
}

export function syncPortalUrl(scope: PortalScope): void {
  if (window.location.protocol === 'file:') return;

  const currentPath = normalizePath(window.location.pathname);
  if (scope === 'user' && (currentPath === '/' || currentPath === '/index.html')) {
    window.history.replaceState({}, '', USER_PORTAL_PATH);
    return;
  }

  if (window.location.search.includes('login=')) {
    const target = scope === 'pengurus' ? getAdminPortalPath() : USER_PORTAL_PATH;
    window.history.replaceState({}, '', target);
  }
}
