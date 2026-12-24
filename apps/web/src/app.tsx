import { useSessionBootstrap } from '@lendshelf/core/hooks/use-session-bootstrap';
import { useEffect } from 'react';
import {
  createBrowserRouter,
  Outlet,
  RouterProvider,
  useNavigate,
  type RouteObject,
} from 'react-router';

import { AppShell } from '@/components/layout/app-shell';
import { ErrorState, PageLoading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { Gate } from '@/gate';
import { setNavigationProbe } from '@/lib/back-close';
import { setNavigator } from '@/lib/navigation';
import { useApplyTheme } from '@/lib/theme';

type PageModule = { default: React.ComponentType };

const RELOADED = 'lendshelf.chunkReload';

/**
 * A lazily loaded page. After a deploy, a tab opened earlier asks for page files that no longer
 * exist; reload once to get the new version instead of showing an error.
 */
const page = (load: () => Promise<PageModule>): Pick<RouteObject, 'lazy'> => ({
  lazy: async () => {
    try {
      const Component = (await load()).default;
      sessionStorage.removeItem(RELOADED);
      return { Component };
    } catch (e) {
      if (!sessionStorage.getItem(RELOADED)) {
        sessionStorage.setItem(RELOADED, '1');
        window.location.reload();
        return { Component: PageLoading };
      }
      throw e;
    }
  },
});

function Root() {
  useApplyTheme();
  useSessionBootstrap();
  const navigate = useNavigate();
  useEffect(() => setNavigator((to, opts) => navigate(to, opts)), [navigate]);
  return (
    <>
      <Outlet />
      <Toaster />
    </>
  );
}

function RouteError() {
  return (
    <div className="mx-auto max-w-md p-8">
      <ErrorState
        message="Something went wrong on this page."
        action={
          <Button variant="outline" onClick={() => window.location.assign('/')}>
            Go to Home
          </Button>
        }
      />
    </div>
  );
}

export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      {
        element: <Gate />,
        children: [
          { path: '/phone', ...page(() => import('@/pages/auth/phone')) },
          { path: '/code', ...page(() => import('@/pages/auth/code')) },
          { path: '/accept-terms', ...page(() => import('@/pages/auth/accept-terms')) },
          { path: '/name', ...page(() => import('@/pages/auth/name')) },
          { path: '/contacts', ...page(() => import('@/pages/me/contacts')) },
          { path: '/privacy', ...page(() => import('@/pages/me/privacy')) },
          { path: '/terms', ...page(() => import('@/pages/me/terms')) },
          {
            element: <AppShell />,
            children: [
              { path: '/', ...page(() => import('@/pages/discover/home')) },
              { path: '/search', ...page(() => import('@/pages/discover/browse')) },
              { path: '/browse/:list', ...page(() => import('@/pages/discover/browse-list')) },
              { path: '/book/:workId', ...page(() => import('@/pages/discover/book')) },
              { path: '/person/:uid', ...page(() => import('@/pages/discover/person')) },
              { path: '/my-books', ...page(() => import('@/pages/library/my-books')) },
              { path: '/copy/:itemId', ...page(() => import('@/pages/library/copy')) },
              { path: '/shelves', ...page(() => import('@/pages/library/shelves')) },
              { path: '/add', ...page(() => import('@/pages/library/add')) },
              { path: '/pick-copy', ...page(() => import('@/pages/library/pick-copy')) },
              { path: '/loans', ...page(() => import('@/pages/loans/loans')) },
              { path: '/loan/:loanId', ...page(() => import('@/pages/loans/loan')) },
              { path: '/loan-history', ...page(() => import('@/pages/loans/loan-history')) },
              { path: '/lend/:itemId', ...page(() => import('@/pages/loans/lend')) },
              { path: '/me', ...page(() => import('@/pages/me/me')) },
              { path: '/wishlist', ...page(() => import('@/pages/me/wishlist')) },
              { path: '/reading', ...page(() => import('@/pages/me/reading')) },
              { path: '/review/:workId', ...page(() => import('@/pages/me/review')) },
              { path: '*', ...page(() => import('@/pages/not-found')) },
            ],
          },
        ],
      },
    ],
  },
];

const router = createBrowserRouter(routes);
// A dialog closed by opening another page must not undo that page change (lib/back-close).
setNavigationProbe(() => router.state.navigation.state !== 'idle');

export function App() {
  return <RouterProvider router={router} />;
}
