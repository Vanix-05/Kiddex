import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Look } from '../../setup/customizeData'
import { ApiError } from '../../teacher/api/client'
import { Bridge } from '../Customize/CustomizeScreen'

/**
 * Dev only (/dev/bridge): the Customize Bridge with no login. ?kid=girl (default)
 * or ?kid=boy; picks are kept on this page only (nothing is saved). "Go to Lobby"
 * opens the boat ticket; ?ticket opens it right away. The name "Bad" shows the
 * unkind-word message.
 */
export function DevBridgeScreen() {
  const [params] = useSearchParams()
  const avatar = params.get('kid') === 'boy' ? 'boy' : 'girl'
  const [look, setLook] = useState<Look>({})
  const [name, setName] = useState<string | null>(null)
  const [ticket, setTicket] = useState(params.has('ticket'))
  return (
    <Bridge
      avatar={avatar}
      buddy="fox"
      youName={name}
      look={look}
      saveLook={setLook}
      onLobby={() => setTicket(true)}
      onLogOut={() => window.location.assign('/')}
      nameTicket={
        ticket
          ? {
              onSave: async (next) => {
                await new Promise((done) => setTimeout(done, 400))
                if (next.toLowerCase() === 'bad') {
                  throw new ApiError('NAME_NOT_KIND', 'That word isn’t kind.', 400)
                }
                setName(next)
              },
              onDone: () => setTicket(false),
            }
          : null
      }
    />
  )
}
