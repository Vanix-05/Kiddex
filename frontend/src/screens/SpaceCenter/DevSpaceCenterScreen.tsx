import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { SpaceCenter } from './SpaceCenter'
import { STATION_BY_ID } from './spaceData'
import { SparkyRewardModal } from './stations/SparkyRewardModal'

/**
 * Dev only (/dev/space-center): previews the complete Space Center experience
 * (Part A Cutscene -> Part B Interactive Space Museum) without requiring login.
 * Supports `?view=museum` to jump directly into the physical museum room.
 */
export function DevSpaceCenterScreen() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [devBadges, setDevBadges] = useState<string[]>([])
  const view = params.get('view')
  const initialMode = view === 'museum' ? 'museum' : view === 'cutscene' ? 'cutscene' : undefined
  const buddy = params.get('buddy') === 'fox' ? 'fox' : 'kitty'

  // ?sparkyReward: the Challenge's reward card (Sparky the dragon) over the museum.
  if (params.has('sparkyReward'))
    return (
      <>
        <SpaceCenter
          student={{ id: 'dev-space', name: 'Ana', avatar: 'girl', buddy, buddyName: 'Kitty', look: {}, badges: [] }}
          saveAs="dev-space-r"
          initialMode="museum"
          onLeave={() => navigate('/dev/lobby')}
        />
        <SparkyRewardModal onMeet={() => navigate('/dev/lobby?open=sparky&space')} onBack={() => navigate('/dev/space-center?view=museum')} />
      </>
    )

  return (
    <SpaceCenter
      student={{
        id: 'dev-space',
        name: 'Ana',
        avatar: 'girl',
        buddy,
        buddyName: buddy === 'fox' ? 'Fox' : 'Kitty',
        look: { hair: 'ginger', shirt: 'mint', youExtra: 'flower', buddyColor: 'purple', buddyExtra: 'scarf' },
        badges: devBadges,
      }}
      saveAs="dev-space"
      initialMode={initialMode}
      onCompleteStation={async (stationId) => {
        const spec = STATION_BY_ID[stationId]
        const already = devBadges.includes(spec.reward.badgeKey)
        if (!already) {
          setDevBadges((prev) =>
            spec.id === 'challenge'
              ? [...prev, spec.reward.badgeKey, 'space']
              : [...prev, spec.reward.badgeKey],
          )
        }
        return { rewarded: !already }
      }}
      onLeave={() => navigate('/dev/lobby?open=island')}
    />
  )
}
