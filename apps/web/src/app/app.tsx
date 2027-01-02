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
  useRevalidator,
  redirect,
  type LoaderFunctionArgs,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { useLogout } from '@/features/auth/use-logout'
import {
  getLocations,
  getExploration,
  LocationError,
} from '@/features/game/locations/location-api'
import { CityEntrance } from '@/features/game/city-entrance'
import { CityInterior } from '@/features/game/city-interior'
import { MailRequestError, readCityStatus } from '@/features/game/mail/mail-api'
import { MarketScreen } from '@/features/game/market/market-screen'
import { MyStoreScreen } from '@/features/game/market/my-store-screen'
import { GameScreen } from '@/features/game/game-screen'
import { toast } from 'sonner'
import { useFullscreen } from './use-fullscreen'
import { MainMenuScreen } from '@/features/main-menu/main-menu-screen'
import { LoadingScreen } from './loading-screen'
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
      hasCharacter={Boolean(character)}
      card={
        <CharacterSummary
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
    const [catalog, position] = await Promise.all([
      getLocations(request.signal),
      getExploration(request.signal),
    ])
    return { ...catalog, position }
  } catch (error) {
    if (error instanceof LocationError && error.code === 'AUTH-06')
      return redirect('/login')
    throw error
  }
}

async function loadCityAccess({ request }: LoaderFunctionArgs) {
  try {
    const position = await getExploration(request.signal)
    return position.locationId ? redirect('/game/entrance') : null
  } catch (error) {
    if (error instanceof LocationError && error.code === 'AUTH-06')
      return redirect('/login')
    throw error
  }
}

async function loadCityInterior({ request }: LoaderFunctionArgs) {
  try {
    const [position, cityStatus] = await Promise.all([
      getExploration(request.signal),
      readCityStatus(request.signal).catch((error: unknown) => {
        if (error instanceof MailRequestError && error.code === 'AUTH-06')
          throw error
        return null
      }),
    ])
    return position.locationId ? redirect('/game/entrance') : { cityStatus }
  } catch (error) {
    if (
      (error instanceof LocationError || error instanceof MailRequestError) &&
      error.code === 'AUTH-06'
    )
      return redirect('/login')
    throw error
  }
}

function reportLocationError(message: string) {
  return (error: unknown) => {
    const code = error instanceof LocationError ? error.code : 'LOC-02'
    toast.error(message, { description: code })
  }
}

function GameRoute() {
  const { character, achievements } = useLoaderData() as {
    character: Character
    achievements: AchievementState
  }
  const navigate = useNavigate()
  const revalidator = useRevalidator()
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
        else void revalidator.revalidate()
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
        children: [
          { index: true, element: <Navigate to="entrance" replace /> },
          {
            path: 'entrance',
            loader: loadLocations,
            element: <CityEntrance />,
            errorElement: (
              <SessionError
                report={reportLocationError(
                  'Não foi possível carregar os arredores.',
                )}
              />
            ),
          },
          {
            path: 'city',
            loader: loadCityInterior,
            element: <CityInterior />,
            errorElement: (
              <SessionError
                report={reportLocationError(
                  'Não foi possível carregar a cidade.',
                )}
              />
            ),
          },
          {
            path: 'city/market',
            loader: loadCityAccess,
            element: <MarketScreen />,
            errorElement: (
              <SessionError
                report={reportLocationError(
                  'Não foi possível carregar o mercado.',
                )}
              />
            ),
          },
          {
            path: 'city/market/store',
            loader: loadCityAccess,
            element: <MyStoreScreen />,
            errorElement: (
              <SessionError
                report={reportLocationError(
                  'Não foi possível carregar seu comércio.',
                )}
              />
            ),
          },
        ],
        errorElement: <SessionError report={showCharacterError} />,
      },
      {
        path: 'character-creation',
        loader: protectedCharacterLoader(getCreationConfig),
        element: <CharacterCreation />,
        errorElement: <SessionError report={showCharacterError} />,
      },
    ],
  },
]

const router = createBrowserRouter(routes)

export function App() {
  useFullscreen()
  return <RouterProvider router={router} />
}
