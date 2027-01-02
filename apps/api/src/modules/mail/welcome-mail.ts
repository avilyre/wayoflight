import type { SendCharacterMailInput } from './mail-store.js'

export const welcomeMail: SendCharacterMailInput = {
  title: 'Boas-vindas à Vila de Oakhaven',
  body: [
    'Saudações, aventureiro! A Vila de Oakhaven recebe você de braços abertos para o início da sua jornada.',
    'Separamos uma Espada Simples e um Arco Simples para ajudar nos primeiros passos. Resgate suas armas e equipe sua favorita no Inventário antes de explorar os arredores.',
  ].join('\n\n'),
  rewards: [
    { itemId: 'weapon_simple_sword', quantity: 1 },
    { itemId: 'weapon_simple_bow', quantity: 1 },
  ],
}
