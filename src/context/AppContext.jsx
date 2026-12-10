import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [initializing, setInitializing] = useState(true)
  const [session, setSession] = useState(null)
  const [membership, setMembership] = useState(null)
  const [membershipLoading, setMembershipLoading] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setInitializing(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadMembership = useCallback(async (user) => {
    if (!user) {
      setMembership(null)
      return
    }
    setMembershipLoading(true)
    const { data, error } = await supabase
      .from('family_members')
      .select('*, family:families(*)')
      .eq('user_id', user.id)
      .maybeSingle()
    if (!error) setMembership(data)
    setMembershipLoading(false)
  }, [])

  useEffect(() => {
    loadMembership(session?.user)
  }, [session?.user?.id, loadMembership, session])

  const refreshMembership = useCallback(() => loadMembership(session?.user), [session, loadMembership])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setMembership(null)
  }, [])

  const family = membership?.family || null
  const familyId = family?.id || null

  const value = {
    session,
    user: session?.user || null,
    initializing,
    membership,
    membershipLoading,
    family,
    familyId,
    refreshMembership,
    signOut,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
