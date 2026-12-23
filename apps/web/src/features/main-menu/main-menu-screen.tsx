import { useNavigate } from 'react-router'
import { BrandScreen } from '@/shared/layouts/brand-screen'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'

export function MainMenuScreen() {
  const navigate = useNavigate()
  return (
    <BrandScreen>
      <Text as="h2" variant="headline-md">
        Menu principal
      </Text>
      <Button
        className="w-full"
        size="lg"
        onClick={() => void navigate('/login')}
      >
        Entrar
      </Button>
      <Button
        variant="outline"
        className="w-full"
        size="lg"
        onClick={() => void navigate('/register')}
      >
        Cadastrar
      </Button>
      <Text variant="label-mono" className="mt-2 normal-case">
        v{__APP_VERSION__}
      </Text>
    </BrandScreen>
  )
}
