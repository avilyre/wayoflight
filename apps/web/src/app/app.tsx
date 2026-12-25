import {
  getAchievements,
  type AchievementState,
} from '@/features/game/achievements/achievement-api'
import { GameToaster } from '@/shared/ui/game-toaster'
import { recoverInventory } from '@/features/characters/inventory-recovery'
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
import {
  getLocations,
  LocationError,
} from '@/features/game/locations/location-api'
import { CityEntranceRedesign } from '@/features/game/redesign/city-entrance-redesign'
import { CityInteriorRedesign } from '@/features/game/redesign/city-interior-redesign'
import { GameScreen } from '@/features/game/game-screen'
import { toast } from 'sonner'
import { useFullscreen } from './use-fullscreen'
import { MainMenuScreenRedesign } from '@/features/main-menu/redesign/main-menu-screen-redesign'
import { LoadingScreen } from './loading-screen'
import { AuthForm } from '@/features/auth/auth-form'
import {
  requireSession,
  SessionError,
} from '@/features/auth/character-selection'
import { CharacterSelectionRedesign } from '@/features/auth/redesign/character-selection-redesign'

import { CharacterCreation } from '@/features/characters/character-creation'
import { CharacterCardRedesign } from '@/features/characters/redesign/character-card-redesign'
import {
  CharacterError,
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
    <CharacterSelectionRedesign
      hasCharacter={Boolean(character)}
      card={
        <CharacterCardRedesign
          character={character}
          onPlay={() => void navigate('/game/entrance')}
          onCreate={() => void navigate('/character-creation')}
        />
      }
    />
  )
}

const loadGame = protectedCharacterLoader(async (signal) => {
  const { character } = await getCharacter(signal)
  if (!character) return redirect('/character-selection')
  const achievements = await getAchievements(signal)
  if (achievements.characterId !== character.id)
    return redirect('/character-selection')
  return { character, achievements }
})

async function loadLocations({ request }: LoaderFunctionArgs) {
  try {
    return await getLocations(request.signal)
  } catch (error) {
    if (error instanceof LocationError && error.code === 'AUTH-06')
      return redirect('/login')
    throw error
  }
}

function reportLocationError(error: unknown) {
  const code = error instanceof LocationError ? error.code : 'LOC-02'
  toast.error('Não foi possível carregar os arredores.', { description: code })
}

function GameRoute() {
  const { character, achievements } = useLoaderData() as {
    character: Character
    achievements: AchievementState
  }
  const navigate = useNavigate()
  const { busy, error, logout } = useLogout({ inlineError: true })
  return (
    <GameScreen
      key={character.id}
      player={character}
      achievementState={achievements}
      content={<Outlet />}
      mutateInventory={updateInventory}
      recoverInventory={(error) =>
        recoverInventory(error, character.id, {
          onSessionExpired: () => void navigate('/login', { replace: true }),
          onCharacterChanged: () =>
            void navigate('/character-selection', { replace: true }),
        })
      }
      reconcileGathering={async (code) => {
        if (code === 'AUTH-06') {
          void navigate('/login', { replace: true })
          return
        }
        const result = await recoverInventory(
          new CharacterError(code === 'GAT-09' ? 'CHAR-10' : code),
          character.id,
          {
            onSessionExpired: () => void navigate('/login', { replace: true }),
            onCharacterChanged: () =>
              void navigate('/character-selection', { replace: true }),
          },
          { silent: true },
        )
        return 'character' in result
          ? (result.character ?? undefined)
          : undefined
      }}
      onCombatExit={() => {
        if (window.location.pathname !== '/game/entrance')
          void navigate('/game/entrance', { replace: true })
      }}
      onSessionExpired={() => void navigate('/login', { replace: true })}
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
        <GameToaster />
        <Outlet />
      </>
    ),
    HydrateFallback: LoadingScreen,
    children: [
      { index: true, element: <Navigate to="/welcome" replace /> },
      { path: 'welcome', element: <MainMenuScreenRedesign /> },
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
        children: [
          { index: true, element: <Navigate to="entrance" replace /> },
          {
            path: 'entrance',
            loader: loadLocations,
            element: <CityEntranceRedesign />,
            errorElement: <SessionError report={reportLocationError} />,
          },
          { path: 'city', element: <CityInteriorRedesign /> },
        ],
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
