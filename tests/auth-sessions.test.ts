import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const db = vi.hoisted(() => ({
  session: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  auditLog: { create: vi.fn() },
}))

vi.mock('@/lib/server/prisma', () => ({ prisma: db }))

let auth: typeof import('@/lib/server/auth')

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-32-bytes-long-enough!!'
  auth = await import('@/lib/server/auth')
})

beforeEach(() => {
  vi.clearAllMocks()
  db.session.create.mockResolvedValue({ id: 's1' })
})

const user = { userId: 'u1', workspaceId: 'w1', role: 'ANALYST' as const }
const request = (headers: Record<string, string>) => new NextRequest('http://localhost/api', { headers })

describe('auth sessions', () => {
  it('issues a token that can be read from a cookie or bearer header', async () => {
    const { accessToken, sessionId } = await auth.createAuthSession(user)
    expect(sessionId).toBe('s1')
    expect(auth.readAuthContext(request({ cookie: `access_token=${accessToken}` }))).toEqual(user)
    expect(auth.readAuthContext(request({ authorization: `Bearer ${accessToken}` }))).toEqual(user)
  })

  it('rejects missing or invalid tokens', () => {
    expect(auth.readAuthContext(request({}))).toBeNull()
    expect(auth.readAuthContext(request({ authorization: 'Bearer nonsense' }))).toBeNull()
  })

  it('rotates a session only with the matching, unexpired refresh token', async () => {
    const created = await auth.createAuthSession(user)
    const stored = {
      id: 's1',
      expiresAt: created.expiresAt,
      refreshTokenHash: db.session.create.mock.calls[0][0].data.refreshTokenHash,
      user: { id: 'u1', workspaceId: 'w1', role: 'ANALYST' },
    }

    db.session.findUnique.mockResolvedValue(stored)
    const rotated = await auth.rotateRefreshSession({ sessionId: 's1', refreshToken: created.refreshToken })
    expect(rotated?.auth).toEqual(user)
    expect(rotated?.refreshToken).not.toBe(created.refreshToken)

    expect(await auth.rotateRefreshSession({ sessionId: 's1', refreshToken: 'wrong' })).toBeNull()
    db.session.findUnique.mockResolvedValue({ ...stored, expiresAt: new Date(0) })
    expect(await auth.rotateRefreshSession({ sessionId: 's1', refreshToken: created.refreshToken })).toBeNull()
    db.session.findUnique.mockResolvedValue(null)
    expect(await auth.rotateRefreshSession({ sessionId: 's1', refreshToken: created.refreshToken })).toBeNull()
  })

  it('revokes a session and records it', async () => {
    await auth.revokeSession({ sessionId: 's1', workspaceId: 'w1', userId: 'u1' })
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { id: 's1', userId: 'u1' } })
    expect(db.auditLog.create).toHaveBeenCalledOnce()
  })

  it('limits ANALYST and VIEWER to dataset actions', () => {
    expect(auth.canAccess('ANALYST', 'dataset:write')).toBe(true)
    expect(auth.canAccess('VIEWER', 'dataset:read')).toBe(true)
    expect(auth.canAccess('VIEWER', 'dataset:write')).toBe(false)
  })
})
