import { StrictMode, Suspense, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  resolveEngineEnvironment,
  type EngineEnvironment,
} from './environments/resolveEnvironment';

function installDebugErrorOverlay() {
  const oldError = console.error;

  window.addEventListener('error', (e) => {
    document.body.innerHTML += `<div style="color: red; position: absolute; z-index: 9999; font-size: 16px; background: black;">${e.error?.stack || e.message}</div>`;
  });

  console.error = (...args) => {
    const msg = args.map(a => (a?.stack || a?.message || String(a))).join(' ');
    if (msg.includes('THREE.TSL')) {
      document.body.innerHTML += `<div style="color: red; position: absolute; z-index: 9999; font-size: 16px; background: black;">${msg}</div>`;
    } else if (!msg.includes('Deprecated')) {
      document.body.innerHTML += `<div style="color: magenta; position: absolute; z-index: 9998; font-size: 12px; background: black;">${msg}</div>`;
    }
    oldError(...args);
  };
}

const ROOT_COMPONENTS: Record<EngineEnvironment, LazyExoticComponent<ComponentType>> = {
  production: lazy(() => import('./environments/ProductionRoot')),
  sandbox: lazy(() => import('./environments/SandboxRoot')),
  studio: lazy(() => import('./environments/StudioRoot')),
};

const resolvedEnvironment = resolveEngineEnvironment();

if (resolvedEnvironment !== 'production') {
  installDebugErrorOverlay();
}

const RootComponent = ROOT_COMPONENTS[resolvedEnvironment];

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div style={{ width: '100vw', height: '100vh', background: '#0a0a0a' }} />}>
      <RootComponent />
    </Suspense>
  </StrictMode>
)
