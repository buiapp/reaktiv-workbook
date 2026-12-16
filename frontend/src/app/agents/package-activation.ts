import type { KernelKind } from '../sheet.types';
import type { SessionEnvironment } from '../embedded-session';

/**
 * Activation of the workbook's saved package requirements: restart Python in a
 * sandbox built from them (never `pip install` into the live interpreter). The
 * host ports stay narrow so the routing is testable without the app or a kernel.
 */
export interface PackageActivationHost {
  /** The window is attached to a Python script started by reaktiv-workbook. */
  embedded(): boolean;
  kernel(): KernelKind;
  sessionEnvironment(): SessionEnvironment | null;
  /** The workbook's saved package requirements (from its document environment). */
  declaredPackages(): string[];
  /** Restart the CLI session's Python in a sandbox with the workbook's packages;
   * resolves with the new session's environment, or null when it reports none. */
  restartSessionWithPackages(): Promise<SessionEnvironment | null>;
  /** Rebuild this window's Pyodide kernel with the workbook's packages. */
  restartKernelWithPackages(): Promise<void>;
  /** Whether the running kernel is configured with exactly the declared packages. */
  packagesActive(): boolean;
}

export interface PackageActivationReport {
  requested: string[];
  activated: string[];
  /** Declared packages the restarted session still lacks; null when unverifiable. */
  missing: string[] | null;
  /** True only when the host could verify the packages; never claim success blindly. */
  verified: boolean;
  message: string;
}

/** The project a requirement names (`Plotly>=5` → `plotly`), compared like PyPI does
 * (PEP 503): the session reports missing packages by name, not as written. */
function projectName(requirement: string): string {
  const trimmed = requirement.trim();
  return (/^[A-Za-z0-9][A-Za-z0-9._-]*/.exec(trimmed)?.[0] ?? trimmed).replace(/[-_.]+/g, '-').toLowerCase();
}

export async function activateWorkbookPackages(host: PackageActivationHost): Promise<PackageActivationReport> {
  const requested = [...host.declaredPackages()];
  if (host.embedded()) {
    // Mirrors the session's own refusal without a restart handoff (session.py):
    // only `reaktiv-workbook edit` can restart its Python, and only with uv present.
    if (!host.sessionEnvironment()?.restart)
      throw new Error('This Python session cannot restart itself with the workbook packages (only reaktiv-workbook edit can, with uv available). Restart the owning script with the packages; agents never install into a live interpreter.');
    const environment = await host.restartSessionWithPackages();
    if (!environment)
      return { requested, activated: [], missing: null, verified: false,
        message: 'Python restarted with the workbook packages, but the session reported no environment to verify. Read get_workbook_environment before continuing.' };
    const missing = [...environment.missing];
    const missingProjects = new Set(missing.map(projectName));
    return { requested, activated: requested.filter(requirement => !missingProjects.has(projectName(requirement))),
      missing, verified: true,
      message: missing.length
        ? `Python restarted in a sandbox; still missing: ${missing.join(', ')}.`
        : 'Python restarted in a sandbox with all declared packages installed.' };
  }
  if (host.kernel() !== 'pyodide')
    throw new Error('Only the browser kernel installs the workbook packages when it restarts. A remote kernel belongs to its host: install the requirements there.');
  await host.restartKernelWithPackages();
  const verified = host.packagesActive();
  return { requested, activated: verified ? requested : [], missing: null, verified,
    message: verified
      ? 'Pyodide kernel restarted with the declared packages.'
      : 'Pyodide kernel restarted, but it was not configured with exactly the declared packages. Read get_workbook_environment before continuing.' };
}
