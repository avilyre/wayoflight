import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { Toaster } from 'sonner'
import { useFullscreen } from './use-fullscreen'
import { MainMenuScreen } from '@/features/main-menu/main-menu-screen'
import { AuthForm } from '@/features/auth/auth-form'
import {
  CharacterSelection,
  requireSession,
  SessionError,
} from '@/features/auth/character-selection'

export const routes: RouteObject[] = [
  {
    element: (
      <>
        <Toaster
          position="top-center"
          theme="dark"
          visibleToasts={3}
          duration={4000}
          toastOptions={{
            classNames: {
              toast: 'game-toast',
              description: 'game-toast-description',
            },
          }}
        />
        <Outlet />
      </>
    ),
    HydrateFallback: () => (
      <p role="status" className="p-6 text-center">
        Carregando…
      </p>
    ),
    children: [
      { index: true, element: <Navigate to="/welcome" replace /> },
      { path: 'welcome', element: <MainMenuScreen /> },
      { path: 'register', element: <AuthForm key="register" register /> },
      { path: 'login', element: <AuthForm key="login" /> },
      {
        path: 'character-selection',
        loader: requireSession,
        element: <CharacterSelection />,
        errorElement: <SessionError />,
      },
    ],
  },
]

const router = createBrowserRouter(routes)

export function App() {
  useFullscreen()
  return <RouterProvider router={router} />
}
