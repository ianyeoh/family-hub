import { ApiError } from '@family-hub/api-client'
import { useState } from 'react'
import { useApi } from '../../api/api-context'
import { useSession } from '../../auth/use-session'
import { useNavigate } from 'react-router'

export type CreateInput = {
  name: string
  homeTz: string
  displayName: string
  colour: string
}

export type CreateStatus = 'idle' | 'creating' | 'failed' | 'noInvite'

export function useCreateHousehold(): {
  status: CreateStatus
  create: (input: CreateInput) => Promise<void>
} {
  const api = useApi()
  const { retry } = useSession()
  const navigate = useNavigate()
  const [status, setStatus] = useState<CreateStatus>('idle')

  async function create(input: CreateInput): Promise<void> {
    if (status === 'creating') return
    setStatus('creating')
    try {
      await api.createHousehold({
        name: input.name.trim(),
        homeTz: input.homeTz,
        profile: { displayName: input.displayName.trim(), colour: input.colour },
      })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'FORBIDDEN') {
        setStatus('noInvite')
        return
      }
      if (!(error instanceof ApiError && error.code === 'HOUSEHOLD_EXISTS')) {
        setStatus('failed')
        return
      }
    }
    await navigate('/', { replace: true })
    await retry()
  }

  return { status, create }
}
