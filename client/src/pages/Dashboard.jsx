import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { claimDailyBonus } from '../api/auth'

function Dashboard() {
  const { auth, signOut, refreshProfile } = useAuth()
  const balance = useMemo(() => (auth.balance ?? 0).toLocaleString(), [auth.balance])
  const [claiming, setClaiming] = useState(false)
  const [claimError, setClaimError] = useState('')
  const [claimSuccess, setClaimSuccess] = useState('')
  const [nextClaimAt, setNextClaimAt] = useState(null)

  useEffect(() => {
    refreshProfile()
      .then((data) => {
        if (data?.lastDailyClaim) {
          const nextAt = new Date(new Date(data.lastDailyClaim).getTime() + 24 * 60 * 60 * 1000)
          setNextClaimAt(nextAt)
        } else {
          setNextClaimAt(null)
        }
      })
      .catch(() => {})
  }, [])

  const canClaim = !nextClaimAt || Date.now() >= new Date(nextClaimAt).getTime()

  const handleClaimDaily = async () => {
    setClaiming(true)
    setClaimError('')
    setClaimSuccess('')

    try {
      const data = await claimDailyBonus(auth.token)
      await refreshProfile()
      setNextClaimAt(data.nextClaimAt ? new Date(data.nextClaimAt) : null)
      setClaimSuccess(data.message)
    } catch (err) {
      setClaimError(err.message)
    } finally {
      setClaiming(false)
    }
  }

  return (
    <section className="page-card">
      <h1>Welcome back, {auth.username}</h1>
      <p>Your account is ready. Use the dashboard to track your balance and prepare for the next hand.</p>
      <div className="stats">
        <div className="stat">
          <strong>Balance</strong>
          <p>${balance}</p>
        </div>
        <div className="stat">
          <strong>Daily Bonus</strong>
          <p>Claim $250 once every 24 hours.</p>
          {claimError && <div className="message error" style={{ marginBottom: '0.75rem' }}>{claimError}</div>}
          {claimSuccess && <div className="message success" style={{ marginBottom: '0.75rem' }}>{claimSuccess}</div>}
          {!canClaim && nextClaimAt && (
            <p style={{ marginBottom: '0.75rem' }}>Next claim available: {nextClaimAt.toLocaleString()}</p>
          )}
          <button className="primary" type="button" onClick={handleClaimDaily} disabled={claiming || !canClaim}>
            {claiming ? 'Claiming…' : canClaim ? 'Claim $250 Daily Bonus' : 'Daily Bonus Claimed'}
          </button>
        </div>
      </div>
      <div className="helper-row" style={{ marginTop: '1.75rem' }}>
        <button className="primary" type="button" onClick={signOut}>
          Sign out
        </button>
      </div>
    </section>
  )
}

export default Dashboard
