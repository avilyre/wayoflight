import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useLoaderData,
  useNavigate,
  redirect,
  type LoaderFunctionArgs,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { useLogout } from '@/features/auth/use-logout'
import { GameScreen } from '@/features/game/game-screen'
import { Toaster } from 'sonner'
import { useFullscreen } from './use-fullscreen'
import { MainMenuScreen } from '@/features/main-menu/main-menu-screen'
import { AuthForm } from '@/features/auth/auth-form'
import {
  CharacterSelection,
  requireSession,
  SessionError,
} from '@/features/auth/character-selection'

import { CharacterCreation } from '@/features/characters/character-creation'
import { CharacterSummary } from '@/features/characters/character-visuals'
import {
  CharacterError,
  characterErrorFeedback,
  updateInventory,
  getCharacter,
  getCreationConfig,
  showCharacterError,
  type Character,
} from '@/features/characters/character-api'

function protectedCharacterLoader<T>(
  load: (signal: AbortSignal) => Promise<T>,
) {
  return async (args: LoaderFunctionArgs) => {
    const session = await requireSession(args)
    if (session instanceof Response) return session
    try {
      return await load(args.request.signal)
    } catch (error) {
      if (error instanceof CharacterError && error.code === 'AUTH-06')
        return redirect('/login')
      throw error
    }
  }
}

function CharacterMenu() {
  const navigate = useNavigate()
  const { character } = useLoaderData() as { character: Character | null }
  return (
    <CharacterSelection
      summary={
        character && (
          <CharacterSummary
            character={character}
            onPlay={() => void navigate('/game')}
          />
        )
      }
    />
  )
}

const loadGame = protectedCharacterLoader(async (signal) => {
  const { character } = await getCharacter(signal)
  return character ?? redirect('/character-selection')
})

function GameRoute() {
  const character = useLoaderData() as Character
  const navigate = useNavigate()
  const { busy, error, logout } = useLogout({ inlineError: true })
  return (
    <GameScreen
      key={character.id}
      player={character}
      mutateInventory={updateInventory}
      recoverInventory={async (error) => {
        const feedback = characterErrorFeedback(error, 'INV-09')
        showCharacterError(error, 'INV-09')
        if (feedback.code === 'AUTH-06') {
          void navigate('/login', { replace: true })
        } else if (['INV-03', 'INV-09', 'CHAR-10'].includes(feedback.code)) {
          try {
            const current = await getCharacter()
            if (current.character?.id !== character.id)
              void navigate('/character-selection', { replace: true })
            return { feedback, ...current }
          } catch (refreshError) {
            if (
              refreshError instanceof CharacterError &&
              refreshError.code === 'AUTH-06'
            )
              void navigate('/login', { replace: true })
          }
        }
        return { feedback }
      }}
      onMenu={() => void navigate('/character-selection')}
      onLogout={() => void logout()}
      logoutBusy={busy}
      logoutError={error}
    />
  )
}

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
        loader: protectedCharacterLoader(getCharacter),
        element: <CharacterMenu />,
        errorElement: <SessionError report={showCharacterError} />,
      },
      {
        path: 'game',
        loader: loadGame,
        element: <GameRoute />,
        errorElement: <SessionError report={showCharacterError} />,
      },
      {
        path: 'character-creation',
        loader: protectedCharacterLoader(getCreationConfig),
        element: <CharacterCreation />,
        errorElement: <SessionError report={showCharacterError} />,
        children: [{ path: 'details' }],
      },
    ],
  },
]

const router = createBrowserRouter(routes)

export function App() {
  useFullscreen()
  return <RouterProvider router={router} />
}
