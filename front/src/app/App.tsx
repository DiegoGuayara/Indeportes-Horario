import { useCallback, useState } from "react";
import { Login } from "../features/auth/Login";
import { ContractorRegistration } from "../features/auth/ContractorRegistration";
import { GuardHome } from "../features/auth/GuardHome";
import { Dashboard } from "../features/schedules/Dashboard";
import { readSession } from "../lib/session";
import type { Session, User } from "../types/auth";

function App() {
  const [session, setSession] = useState<Session | null>(() => readSession());
  const [showRegistration, setShowRegistration] = useState(false);
  const logout = useCallback(() => {
    sessionStorage.removeItem("indeportes-session");
    setSession(null);
  }, []);
  const updateUser = useCallback((user: User) => {
    setSession((current) => {
      if (!current) return current;
      const updated = { ...current, user };
      sessionStorage.setItem("indeportes-session", JSON.stringify(updated));
      return updated;
    });
  }, []);

  if (!session)
    return showRegistration ? (
      <ContractorRegistration onBack={() => setShowRegistration(false)} />
    ) : (
      <Login
        onLogin={setSession}
        onRegister={() => setShowRegistration(true)}
      />
    );
  if (session.user.role === "GUARD")
    return (
      <GuardHome
        session={session}
        onLogout={logout}
        onUserUpdated={updateUser}
      />
    );
  return (
    <Dashboard session={session} onLogout={logout} onUserUpdated={updateUser} />
  );
}

export default App;
