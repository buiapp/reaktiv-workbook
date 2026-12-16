import { describe, expect, it, vi } from 'vitest';
import { activateWorkbookPackages, type PackageActivationHost } from './package-activation';

function host(overrides: Partial<PackageActivationHost> = {}): PackageActivationHost {
  return {
    embedded: () => false, kernel: () => 'pyodide', sessionEnvironment: () => null,
    declaredPackages: () => ['plotly', 'scikit-learn'],
    restartSessionWithPackages: vi.fn(async () => ({sandboxed: true, restart: true, missing: []})),
    restartKernelWithPackages: vi.fn(async () => undefined),
    packagesActive: () => true,
    ...overrides,
  };
}

describe('activateWorkbookPackages', () => {
  it('restarts a CLI session in the sandbox and verifies each declared package from its environment', async () => {
    const m = host({embedded: () => true, sessionEnvironment: () => ({sandboxed: false, restart: true, missing: ['scikit-learn']}),
      restartSessionWithPackages: vi.fn(async () => ({sandboxed: true, restart: true, missing: ['scikit-learn']}))});
    const report = await activateWorkbookPackages(m);
    expect(m.restartSessionWithPackages).toHaveBeenCalledOnce();
    expect(m.restartKernelWithPackages).not.toHaveBeenCalled();
    expect(report).toEqual({requested: ['plotly', 'scikit-learn'], activated: ['plotly'],
      missing: ['scikit-learn'], verified: true,
      message: 'Python restarted in a sandbox; still missing: scikit-learn.'});
  });

  it('matches missing packages by project name, whatever version or spelling the requirement uses', async () => {
    // The session reports missing packages by bare name; requirements carry versions and extras.
    const report = await activateWorkbookPackages(host({embedded: () => true,
      declaredPackages: () => ['Plotly>=5.0', 'scikit_learn[extra] ~= 1.5', 'numpy'],
      sessionEnvironment: () => ({sandboxed: false, restart: true, missing: []}),
      restartSessionWithPackages: async () => ({sandboxed: true, restart: true, missing: ['Plotly', 'scikit_learn']})}));
    expect(report.activated).toEqual(['numpy']);
    expect(report.missing).toEqual(['Plotly', 'scikit_learn']);
  });

  it('says so when the restarted session reports no environment instead of claiming success', async () => {
    const report = await activateWorkbookPackages(host({embedded: () => true, sessionEnvironment: () => ({sandboxed: false, restart: true, missing: []}),
      restartSessionWithPackages: async () => null}));
    expect(report.verified).toBe(false);
    expect(report.activated).toEqual([]);
    expect(report.message).toContain('verify');
  });

  it('refuses a plain script session that has no restart handoff, without restarting anything', async () => {
    const m = host({embedded: () => true, sessionEnvironment: () => ({sandboxed: false, restart: false, missing: ['plotly']}),
      restartSessionWithPackages: vi.fn(async () => ({sandboxed: true, restart: true, missing: []}))});
    await expect(activateWorkbookPackages(m)).rejects.toThrow('cannot restart itself');
    expect(m.restartSessionWithPackages).not.toHaveBeenCalled();
    expect(m.restartKernelWithPackages).not.toHaveBeenCalled();
  });

  it('refuses a remote kernel whose host installs its own dependencies', async () => {
    const m = host({kernel: () => 'remote'});
    await expect(activateWorkbookPackages(m)).rejects.toThrow('remote kernel');
    expect(m.restartKernelWithPackages).not.toHaveBeenCalled();
  });

  it('rebuilds the Pyodide kernel and reports verification honestly from packagesActive', async () => {
    const m = host();
    const report = await activateWorkbookPackages(m);
    expect(m.restartKernelWithPackages).toHaveBeenCalledOnce();
    expect(m.restartSessionWithPackages).not.toHaveBeenCalled();
    expect(report).toEqual({requested: ['plotly', 'scikit-learn'], activated: ['plotly', 'scikit-learn'],
      missing: null, verified: true, message: 'Pyodide kernel restarted with the declared packages.'});
    const unverified = await activateWorkbookPackages(host({packagesActive: () => false}));
    expect(unverified.verified).toBe(false);
    expect(unverified.activated).toEqual([]);
    expect(unverified.message).toContain('not configured');
  });
});
